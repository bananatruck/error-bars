import { describe, expect, it } from 'vitest'
import { roundResult, roundedText, unrounded } from '../src/core/rounding.ts'

const t = (v: number, s: number, f?: 'auto' | 1 | 2) => roundedText(roundResult(v, s, f))

describe('reporting to one or two significant figures', () => {
  it('Rochester tutorial: the correct forms', () => {
    expect(t(9.82, 0.02385)).toBe('9.82 ± 0.02')
    expect(t(10.0, 1.5)).toBe('10.0 ± 1.5')
    // The tutorial's counted N = 4 ± 1 uses one figure; the automatic rule keeps two when the uncertainty starts with 1.
    expect(t(4, 1, 1)).toBe('4 ± 1')
    expect(t(4, 1)).toBe('4.0 ± 1.0')
  })

  it('UBC Okanagan appendix: 9.98328 ± 0.067695 is reported as 9.98 ± 0.07', () => {
    expect(t(9.98328, 0.067695)).toBe('9.98 ± 0.07')
    expect(t(9.98328, 0.067695, 1)).toBe('9.98 ± 0.07')
  })

  it('UBC Okanagan appendix: scientific notation shares one power of ten', () => {
    expect(t(6.4e-34, 0.3e-34)).toBe('(6.4 ± 0.3) × 10^-34')
  })

  it('two figures when the uncertainty starts with 1, one otherwise', () => {
    expect(t(9.7656, 0.2229)).toBe('9.8 ± 0.2')
    expect(t(9.7656, 0.2229, 2)).toBe('9.77 ± 0.22')
    expect(t(1002.922, 19.8358)).toBe('1003 ± 20')
    expect(t(3.14159, 0.0123)).toBe('3.142 ± 0.012')
  })

  it('rounding up across a power of ten moves the decimal place', () => {
    expect(t(2.3456, 0.0996)).toBe('2.3 ± 0.1')
    expect(t(2.3456, 0.0996, 2)).toBe('2.35 ± 0.10')
  })

  it('large values keep whole digits until the thousands, then switch to scientific notation', () => {
    expect(t(12345, 300)).toBe('12300 ± 300')
    expect(t(123456, 3000)).toBe('(1.23 ± 0.03) × 10^5')
  })

  it('negative values and an exact zero uncertainty', () => {
    expect(t(-0.0423, 0.0031)).toBe('-0.042 ± 0.003')
    expect(t(-0.004, 0.03)).toBe('0.00 ± 0.03')
    expect(t(2.5, 0)).toBe('2.5 ± 0')
  })

  it('unrounded numbers keep seven significant figures', () => {
    expect(unrounded(9.765590687774262)).toBe('9.765591')
    expect(unrounded(0)).toBe('0')
  })
})
