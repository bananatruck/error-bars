// First-order (linear) propagation of independent uncertainties:
//   sigma_f^2 = sum over inputs of (df/dx_i * sigma_i)^2
// evaluated at the measured values. Each term is kept so the working can show it.

import type { Node } from './ast.ts'
import { variables } from './ast.ts'
import { evaluate, valueAndDerivative } from './evaluate.ts'
import { partialDerivative } from './symbolic.ts'

export interface Measurement {
  name: string
  value: number
  sigma: number
}

export interface Term {
  name: string
  value: number
  sigma: number
  /** The partial derivative df/dx at the measured values (forward-mode differentiation). */
  derivative: number
  /** The simplified symbolic derivative, for display; undefined when it could not be checked against `derivative`. */
  symbolic: Node | undefined
  /** derivative * sigma: this input's contribution to the uncertainty of the result, with sign. */
  contribution: number
  /** contribution^2 / sum of all contribution^2, or 0 when the total is 0. */
  share: number
}

export type Linear =
  | { ok: true; value: number; sigma: number; terms: Term[] }
  | { ok: false; value: number; reason: string; terms: Term[] }

export class InputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InputError'
  }
}

export function checkInputs(expr: Node, inputs: readonly Measurement[]): void {
  for (const name of variables(expr)) {
    const m = inputs.find((i) => i.name === name)
    if (!m) throw new InputError(`Give a value and an uncertainty for ${name}.`)
    if (!Number.isFinite(m.value)) throw new InputError(`The value of ${name} is not a number.`)
    if (!Number.isFinite(m.sigma)) throw new InputError(`The uncertainty of ${name} is not a number.`)
    if (m.sigma < 0) throw new InputError(`The uncertainty of ${name} is negative; write it as a positive number.`)
  }
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
}

export function propagate(expr: Node, inputs: readonly Measurement[]): Linear {
  checkInputs(expr, inputs)
  const order = variables(expr)
  const env: Record<string, number> = {}
  for (const m of inputs) env[m.name] = m.value
  const value = evaluate(expr, env)
  if (!Number.isFinite(value)) {
    throw new InputError('The formula has no finite value at these measurements (for example a division by zero).')
  }
  const terms: Term[] = []
  let bad: string | undefined
  for (const name of order) {
    const m = inputs.find((i) => i.name === name)!
    const { d } = valueAndDerivative(expr, env, name)
    let symbolic: Node | undefined
    try {
      const s = partialDerivative(expr, name, order)
      symbolic = close(evaluate(s, env), d) ? s : undefined
    } catch {
      symbolic = undefined
    }
    if (!Number.isFinite(d) && m.sigma > 0 && bad === undefined) {
      bad = `The derivative with respect to ${name} does not exist at ${name} = ${m.value}, so the linear method cannot be used here.`
    }
    terms.push({ name, value: m.value, sigma: m.sigma, derivative: d, symbolic, contribution: d * m.sigma, share: 0 })
  }
  if (bad !== undefined) return { ok: false, value, reason: bad, terms }
  // A zero uncertainty contributes exactly 0 even where the derivative is infinite.
  const squares = terms.map((t) => (t.sigma === 0 ? 0 : t.contribution ** 2))
  const total = squares.reduce((a, b) => a + b, 0)
  terms.forEach((t, i) => {
    if (t.sigma === 0) t.contribution = 0
    t.share = total === 0 ? 0 : squares[i]! / total
  })
  return { ok: true, value, sigma: Math.sqrt(total), terms }
}
