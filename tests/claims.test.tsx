// Every number the landing page states is computed here and looked up in its HTML,
// so the page cannot drift from what the code does.

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import { calculate, type CalcState } from '../src/core/calculate.ts'
import { roundResult, roundedText, unrounded, type Figures } from '../src/core/rounding.ts'
import { RULE } from '../src/core/compare.ts'
import { EXAMPLES, SOURCES } from '../src/samples/examples.ts'
import { HeroDemo } from '../src/ui/HeroDemo.tsx'
import { DEFAULT_DRAWS, DEFAULT_SEED } from '../src/ui/Workbench.tsx'

function run(id: string, figures: Figures = 'auto') {
  const e = EXAMPLES.find((x) => x.id === id)!
  const state: CalcState = { formula: e.formula, unit: e.unit, inputs: e.inputs, draws: DEFAULT_DRAWS, seed: DEFAULT_SEED, figures }
  const c = calculate(state)
  if (!c.ok || !c.linear.ok) throw new Error('example did not calculate')
  return { c, linear: c.linear }
}

describe('the numbers on the landing page', () => {
  const html = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html')
  const page = (html.body.textContent ?? '').replace(/\s+/g, ' ')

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

  it('the published answers, the draws and the number of checks', () => {
    const worked = EXAMPLES.filter((e) => e.kind === 'worked')
    expect(new Set(worked.map((e) => e.source!.url)).size).toBe(Object.keys(SOURCES).length)
    expect(page).toContain(`${worked.length} published answers from ${Object.keys(SOURCES).length} university lab handouts`)
    expect(page).toContain(`${DEFAULT_DRAWS.toLocaleString('en-US')} simulated experiments`)
    const checks = ['width', 'shift', 'skew', 'tails'].filter((k) => k in RULE).length + 1 // plus draws with no number
    expect(checks).toBe(5)
    expect(page).toContain('which of its five checks failed')
  })

  it("the handout table's last column is what the calculator gives", () => {
    const cells = [...html.querySelectorAll('.handouts tbody tr')].map((r) => r.lastElementChild!.textContent)
    const ours = (id: string, figures: Figures = 'auto', unit = '') => roundedText(run(id, figures).c.linearRounded!, unit)
    expect(cells).toEqual([ours('bucknell', 2), ours('ubc', 'auto', 'cm/s²'), ours('rochester-power', 1), ours('rochester-sum'), ours('rochester-product')])
  })
})

describe('the pendulum in the hero', () => {
  it('is labelled as sample data and opens on the disagreement', () => {
    render(<HeroDemo />)
    expect(screen.getByText('Sample data, made up for this app')).toBeInTheDocument()
    expect(screen.getByText('These two disagree.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /By derivatives: 9\.79, from 6\.8\d? to 12\.8/ })).toBeInTheDocument()
  })

  it('agrees once the period is timed well', () => {
    render(<HeroDemo />)
    fireEvent.change(screen.getByRole('slider'), { target: { value: '0.02' } })
    expect(screen.getByText('T = 1.97 ± 0.02 s')).toBeInTheDocument()
    expect(screen.getByText('The two agree.')).toBeInTheDocument()
  })
})
