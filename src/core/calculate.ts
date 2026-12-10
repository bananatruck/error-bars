// Everything the page shows for one set of inputs, as one pure function the tests can call.

import type { Node } from './ast.ts'
import { variables } from './ast.ts'
import { parseFormula, ParseError } from './parse.ts'
import { propagate, InputError, type Linear, type Measurement } from './propagate.ts'
import { simulate, type Simulation } from './montecarlo.ts'
import { compare, type Verdict } from './compare.ts'
import { roundResult, roundedText, unrounded, type Figures, type Rounded } from './rounding.ts'
import { toText } from './symbolic.ts'

export interface InputRow {
  name: string
  value: string
  sigma: string
  unit: string
}

export interface CalcState {
  formula: string
  unit: string
  inputs: InputRow[]
  draws: number
  seed: number
  figures: Figures
}

export type Calculation =
  | { ok: false; stage: 'formula'; message: string; position: number }
  | { ok: false; stage: 'inputs'; message: string; names: string[] }
  | {
      ok: true
      name: string
      expr: Node
      names: string[]
      measurements: Measurement[]
      linear: Linear
      linearRounded: Rounded | undefined
      mc: Simulation
      mcRounded: Rounded | undefined
      verdict: Verdict
    }

/** Read a number the way a student types it: "0.962", "1.6e-19", "2,5" with a decimal comma. */
export function readNumber(text: string): number {
  const t = text.trim().replace('−', '-').replace(/^(-?\d+),(\d+)$/, '$1.$2')
  if (t === '' || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return Number.NaN
  return Number(t)
}

/** The input rows for a formula's variables, keeping what was typed for names that are still there. */
export function rowsFor(names: readonly string[], previous: readonly InputRow[]): InputRow[] {
  return names.map((name) => previous.find((r) => r.name === name) ?? { name, value: '', sigma: '', unit: '' })
}

export function namesIn(formula: string): string[] | undefined {
  try {
    return variables(parseFormula(formula).expr)
  } catch {
    return undefined
  }
}

export function calculate(state: CalcState): Calculation {
  let parsed
  try {
    parsed = parseFormula(state.formula)
  } catch (e) {
    if (e instanceof ParseError) return { ok: false, stage: 'formula', message: e.message, position: e.position }
    throw e
  }
  const names = variables(parsed.expr)
  if (names.length === 0) {
    return { ok: false, stage: 'formula', message: 'The formula has no measured quantities in it; add at least one name, such as L or T.', position: 0 }
  }
  const measurements: Measurement[] = []
  const missing: string[] = []
  for (const name of names) {
    const row = state.inputs.find((r) => r.name === name)
    const value = readNumber(row?.value ?? '')
    const sigma = readNumber(row?.sigma ?? '')
    if (Number.isNaN(value) || Number.isNaN(sigma)) missing.push(name)
    else measurements.push({ name, value, sigma })
  }
  if (missing.length > 0) {
    return { ok: false, stage: 'inputs', message: `Type a value and an uncertainty for ${missing.join(', ')}.`, names: missing }
  }
  let linear: Linear
  try {
    linear = propagate(parsed.expr, measurements)
  } catch (e) {
    if (e instanceof InputError) return { ok: false, stage: 'inputs', message: e.message, names: [] }
    throw e
  }
  const mc = simulate(parsed.expr, measurements, state.draws, state.seed)
  const verdict = compare(linear, mc)
  return {
    ok: true,
    name: parsed.name ?? 'f',
    expr: parsed.expr,
    names,
    measurements,
    linear,
    linearRounded: linear.ok ? roundResult(linear.value, linear.sigma, state.figures) : undefined,
    mc,
    mcRounded: Number.isFinite(mc.mean) && Number.isFinite(mc.sd) ? roundResult(mc.mean, mc.sd, state.figures) : undefined,
    verdict,
  }
}

const FIGURE_WORDS: Record<string, string> = {
  auto: 'uncertainty to two significant figures when it starts with 1, otherwise one',
  '1': 'uncertainty to one significant figure',
  '2': 'uncertainty to two significant figures',
}

/** The working as plain text, for pasting into a lab report. */
export function reportText(c: Extract<Calculation, { ok: true }>, state: CalcState): string {
  const unitOf = (n: string): string => state.inputs.find((r) => r.name === n)?.unit ?? ''
  const u = (s: string): string => (s ? ` ${s}` : '')
  const lines: string[] = []
  lines.push(`${c.name} = ${toText(c.expr)}`)
  lines.push(c.measurements.map((m) => `${m.name} = ${m.value} ± ${m.sigma}${u(unitOf(m.name))}`).join(', '))
  lines.push('')
  lines.push('Linear propagation of independent uncertainties:')
  for (const t of c.linear.terms) {
    const sym = t.symbolic ? `${toText(t.symbolic)} = ` : ''
    lines.push(`  d${c.name}/d${t.name} = ${sym}${unrounded(t.derivative)}`)
    lines.push(`  |d${c.name}/d${t.name}| σ_${t.name} = ${unrounded(Math.abs(t.derivative))} × ${t.sigma} = ${unrounded(Math.abs(t.contribution))}`)
  }
  if (c.linear.ok) {
    const squares = c.linear.terms.map((t) => `${unrounded(Math.abs(t.contribution))}²`).join(' + ')
    lines.push(`  σ_${c.name} = √(${squares}) = ${unrounded(c.linear.sigma)}`)
    lines.push(`Result: ${c.name} = ${roundedText(c.linearRounded!, state.unit)} (${FIGURE_WORDS[String(state.figures)]})`)
  } else {
    lines.push(`  ${c.linear.reason}`)
  }
  lines.push('')
  lines.push(`Monte Carlo check: ${c.mc.draws} normal draws per input, seed ${c.mc.seed}.`)
  if (c.mcRounded) lines.push(`  mean ± standard deviation: ${roundedText(c.mcRounded, state.unit)}; central 68% of draws from ${unrounded(c.mc.low)} to ${unrounded(c.mc.high)}`)
  if (c.verdict.kind === 'agree') lines.push('  The two methods agree under the stated rule.')
  else if (c.verdict.kind === 'disagree') for (const r of c.verdict.reasons) lines.push(`  Disagree: ${r.text}`)
  else lines.push(`  ${c.verdict.text}`)
  lines.push('')
  lines.push('Assumes independent inputs and Gaussian uncertainties. Units are labels and were not checked.')
  return lines.join('\n')
}
