// Every number the landing page states is computed here and looked up on the rendered page,
// so the page cannot drift from what the code does.

import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { App } from '../src/App.tsx'
import { calculate, type CalcState } from '../src/core/calculate.ts'
import { roundResult, roundedText, unrounded, type Figures } from '../src/core/rounding.ts'
import { RULE } from '../src/core/compare.ts'
import { EXAMPLES, SOURCES } from '../src/samples/examples.ts'
import { FACTS } from '../src/facts.ts'
import { DEFAULT_DRAWS, DEFAULT_SEED } from '../src/ui/Workbench.tsx'

function run(id: string, figures: Figures = 'auto') {
  const e = EXAMPLES.find((x) => x.id === id)!
  const state: CalcState = { formula: e.formula, unit: e.unit, inputs: e.inputs, draws: DEFAULT_DRAWS, seed: DEFAULT_SEED, figures }
  const c = calculate(state)
  if (!c.ok || !c.linear.ok) throw new Error('example did not calculate')
  return { c, linear: c.linear }
}

describe('the numbers on the landing page', () => {
  const { container } = render(<App />)
  const page = container.textContent ?? ''

  it('hand-timed pendulum: 10 ± 3 by derivatives, 11 ± 4 by simulation, 25% wider', () => {
    const { c, linear } = run('pendulum-1')
    expect(roundedText(c.linearRounded!)).toBe('10 ± 3')
    expect(roundedText(c.mcRounded!)).toBe('11 ± 4')
    expect(Math.round((c.mc.sd / linear.sigma - 1) * 100)).toBe(25)
    expect(page).toContain('says 10 ± 3 m/s², while the simulation says 11 ± 4. Its spread is 25% wider')
  })

  it('Bucknell: 9.77 ± 0.22 with two figures, the period 79% of the variance', () => {
    const { c, linear } = run('bucknell', 2)
    expect(roundedText(c.linearRounded!)).toBe('9.77 ± 0.22')
    expect(Math.round(linear.terms.find((t) => t.name === 'T')!.share * 100)).toBe(79)
    expect(page).toContain('9.77 ± 0.22')
    expect(page).toContain('79% of the variance')
  })

  it("Maya's mistake: dropping the factor of 2 on the period gives 9.765591 ± 0.1420", () => {
    const L = 0.96
    const T = 1.97
    const g = (4 * Math.PI ** 2 * L) / T ** 2
    const wrong = g * Math.hypot(0.01 / L, 0.02 / T)
    expect(`${unrounded(g)} ± ${wrong.toPrecision(4)}`).toBe('9.765591 ± 0.1420')
    expect(page).toContain('9.765591 ± 0.1420')
  })

  it('Rochester: 100 ± 20, not 100 ± 14', () => {
    expect(roundedText(roundResult(100, Math.SQRT2 * 10))).toBe('100 ± 14')
    expect(page).toContain('100 ± 14')
    expect(page).toContain('100 ± 20')
  })

  it('the facts strip', () => {
    const worked = EXAMPLES.filter((e) => e.kind === 'worked')
    expect(String(worked.length)).toBe(FACTS[0].big)
    expect(new Set(worked.map((e) => e.source!.url)).size).toBe(Object.keys(SOURCES).length)
    expect(FACTS[0].text).toContain(`${Object.keys(SOURCES).length} university lab handouts`)
    expect(DEFAULT_DRAWS.toLocaleString('en-US')).toBe(FACTS[1].big)
    const checks = ['width', 'shift', 'skew', 'tails'].filter((k) => k in RULE).length + 1 // plus draws with no number
    expect(String(checks)).toBe(FACTS[2].big)
    for (const f of FACTS) expect(page).toContain(f.text)
  })

  it('labels the sample data in the hero', () => {
    expect(page).toContain('Sample data, made up for this app')
  })
})
