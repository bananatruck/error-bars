import { describe, expect, it } from 'vitest'
import { calculate, readNumber, reportText, rowsFor, type CalcState } from '../src/core/calculate.ts'

const base: CalcState = {
  formula: 'g = 4 pi^2 L / T^2',
  unit: 'm/s²',
  inputs: [
    { name: 'L', value: '0.96', sigma: '0.01', unit: 'm' },
    { name: 'T', value: '1.97', sigma: '0.02', unit: 's' },
  ],
  draws: 10_000,
  seed: 1,
  figures: 2,
}

describe('reading what a student types', () => {
  it('reads decimals, exponents, a decimal comma and a typographic minus', () => {
    expect(readNumber('0.962')).toBe(0.962)
    expect(readNumber(' 1.6e-19 ')).toBe(1.6e-19)
    expect(readNumber('2,5')).toBe(2.5)
    expect(readNumber('−3')).toBe(-3)
    expect(readNumber('.5')).toBe(0.5)
  })

  it('rejects text that is not one number', () => {
    for (const s of ['', 'abc', '1.2.3', '1e', '0x10', '1 000']) expect(readNumber(s), s).toBeNaN()
  })

  it('keeps typed rows for names still in the formula', () => {
    expect(rowsFor(['T', 'm'], base.inputs)).toEqual([base.inputs[1], { name: 'm', value: '', sigma: '', unit: '' }])
  })
})

describe('calculate', () => {
  it('gives both answers and the verdict', () => {
    const c = calculate(base)
    expect(c.ok).toBe(true)
    if (!c.ok) return
    expect(c.name).toBe('g')
    expect(c.linearRounded).toMatchObject({ value: '9.77', sigma: '0.22' })
    expect(c.verdict.kind).toBe('agree')
  })

  it('reports a formula error with its position', () => {
    expect(calculate({ ...base, formula: 'g = 4 pi^2 L / (T^2' })).toMatchObject({ ok: false, stage: 'formula', position: 15 })
  })

  it('names the inputs that are missing or unreadable', () => {
    const c = calculate({ ...base, inputs: [{ ...base.inputs[0]!, sigma: '' }, base.inputs[1]!] })
    expect(c).toMatchObject({ ok: false, stage: 'inputs', names: ['L'] })
  })

  it('refuses a formula with nothing measured in it', () => {
    expect(calculate({ ...base, formula: 'x = 2 pi' })).toMatchObject({ ok: false, stage: 'formula' })
  })

  it('writes the working as plain text for a report', () => {
    const c = calculate(base)
    if (!c.ok) throw new Error('expected a result')
    const text = reportText(c, base)
    expect(text).toContain('g = 4*pi^2*L/T^2')
    expect(text).toContain('L = 0.96 ± 0.01 m, T = 1.97 ± 0.02 s')
    expect(text).toContain('dg/dT = -8*pi^2*L/T^3 = -9.914305')
    expect(text).toContain('|dg/dT| σ_T = 9.914305 × 0.02 = 0.1982861')
    expect(text).toContain('σ_g = √(0.1017249² + 0.1982861²) = 0.2228572')
    expect(text).toContain('Result: g = 9.77 ± 0.22 m/s² (uncertainty to two significant figures)')
    expect(text).toContain('seed 1')
    expect(text).toContain('Units are labels and were not checked.')
  })
})
