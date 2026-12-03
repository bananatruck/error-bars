import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { parseExpression } from '../src/core/parse.ts'
import { propagate, InputError, type Linear } from '../src/core/propagate.ts'
import { roundResult, roundedText } from '../src/core/rounding.ts'
import { EXAMPLES } from '../src/samples/examples.ts'
import { fromExample } from './helpers.ts'

function ok(l: Linear): Extract<Linear, { ok: true }> {
  if (!l.ok) throw new Error(l.reason)
  return l
}
const example = (id: string) => fromExample(EXAMPLES.find((e) => e.id === id)!)

// Worked examples from university lab handouts, read on 2026-12-02 (URLs in src/samples/examples.ts and the README).
describe('worked examples from lab handouts', () => {
  it('Bucknell PHYS 211 Appendix A: g = 9.77 m/s^2, delta g = 0.22 m/s^2', () => {
    const { expr, inputs } = example('bucknell')
    const r = ok(propagate(expr, inputs))
    expect(r.value.toFixed(2)).toBe('9.77')
    expect(r.sigma.toFixed(2)).toBe('0.22')
    // The handout's two contributions, 0.10 from L and 0.20 from T (it varies each input by its uncertainty).
    expect(Math.abs(r.terms[0]!.contribution).toFixed(2)).toBe('0.10')
    expect(Math.abs(r.terms[1]!.contribution).toFixed(2)).toBe('0.20')
    expect(roundedText(roundResult(r.value, r.sigma, 2), 'm/s²')).toBe('9.77 ± 0.22 m/s²')
  })

  it('UBC Okanagan PHYS 231 Appendix V: delta g = 19.8 cm/s^2, g = 10.0 ± 0.2 m/s^2', () => {
    const { expr, inputs } = example('ubc')
    const r = ok(propagate(expr, inputs))
    expect(r.value).toBeCloseTo(1002.922, 3) // the handout prints 10.02922... m/s^2
    expect(r.sigma.toFixed(1)).toBe('19.8')
    // In m/s^2 with one significant figure, as the handout reports it.
    expect(roundedText(roundResult(r.value / 100, r.sigma / 100, 1))).toBe('10.0 ± 0.2')
  })

  it('Rochester tutorial: (10 ± 1)^2 = 100 ± 20, not the 100 ± 14 of treating A*A as independent', () => {
    for (const src of ['A * A', 'A^2']) {
      const r = ok(propagate(parseExpression(src), [{ name: 'A', value: 10, sigma: 1 }]))
      expect(r.sigma).toBe(20)
      expect(roundedText(roundResult(r.value, r.sigma))).toBe('100 ± 20')
    }
  })

  it('Rochester tutorial: 100 ± 3 plus 6 ± 4 is 106 ± 5', () => {
    const r = ok(propagate(...Object.values(example('rochester-sum')) as [never, never]))
    expect(r.sigma).toBe(5)
    expect(roundedText(roundResult(r.value, r.sigma))).toBe('106 ± 5')
  })

  it('Rochester tutorial: 100 ± 0.3 times 6 ± 0.4 is 600 ± 40', () => {
    const { expr, inputs } = example('rochester-product')
    const r = ok(propagate(expr, inputs))
    expect(r.sigma).toBeCloseTo(40.04, 2) // 600 * sqrt((0.3/100)^2 + (0.4/6)^2)
    expect(roundedText(roundResult(r.value, r.sigma))).toBe('600 ± 40')
  })
})

const finite = (min: number, max: number) => fc.double({ min, max, noNaN: true, noDefaultInfinity: true })

describe('properties', () => {
  it('a linear formula agrees exactly with the analytic result sqrt(sum (a_i sigma_i)^2)', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(finite(-50, 50), finite(-100, 100), finite(0, 10)), { minLength: 1, maxLength: 5 }), finite(-10, 10), (rows, c) => {
        const src = `${c} + ` + rows.map(([a], i) => `(${a})*x${i}`).join(' + ')
        const inputs = rows.map(([, value, sigma], i) => ({ name: `x${i}`, value, sigma }))
        const r = ok(propagate(parseExpression(src), inputs))
        const analytic = Math.sqrt(rows.reduce((s, [a, , sigma]) => s + (a * sigma) ** 2, 0))
        return Math.abs(r.sigma - analytic) <= 1e-12 * Math.max(1, analytic)
      }),
      { numRuns: 300 },
    )
  })

  it('independent uncertainties of a sum add in quadrature', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(finite(-1e3, 1e3), finite(0, 1e2)), { minLength: 1, maxLength: 6 }), (rows) => {
        const src = rows.map((_, i) => `x${i}`).join(' + ')
        const r = ok(propagate(parseExpression(src), rows.map(([value, sigma], i) => ({ name: `x${i}`, value, sigma }))))
        const quad = Math.sqrt(rows.reduce((s, [, sigma]) => s + sigma * sigma, 0))
        return Math.abs(r.sigma - quad) <= 1e-12 * Math.max(1, quad)
      }),
      { numRuns: 300 },
    )
  })

  it('scaling a variable\'s uncertainty by k scales its term by k and leaves the others alone', () => {
    fc.assert(
      fc.property(finite(0.5, 2), finite(0.5, 3), finite(0.001, 0.05), finite(0.001, 0.05), finite(0.1, 10), (L, T, sL, sT, k) => {
        const expr = parseExpression('4 pi^2 L / T^2')
        const a = ok(propagate(expr, [{ name: 'L', value: L, sigma: sL }, { name: 'T', value: T, sigma: sT }]))
        const b = ok(propagate(expr, [{ name: 'L', value: L, sigma: k * sL }, { name: 'T', value: T, sigma: sT }]))
        const close = (x: number, y: number) => Math.abs(x - y) <= 1e-12 * Math.max(1, Math.abs(x))
        return close(b.terms[0]!.contribution, k * a.terms[0]!.contribution) && close(b.terms[1]!.contribution, a.terms[1]!.contribution)
      }),
      { numRuns: 300 },
    )
  })

  it('scaling the formula by a constant scales every term by that constant', () => {
    fc.assert(
      fc.property(finite(-20, 20).filter((c) => c !== 0), finite(0.5, 2), finite(0.5, 3), (c, L, T) => {
        const inputs = [{ name: 'L', value: L, sigma: 0.01 }, { name: 'T', value: T, sigma: 0.02 }]
        const a = ok(propagate(parseExpression('L / T^2'), inputs))
        const b = ok(propagate(parseExpression(`(${c}) * L / T^2`), inputs))
        return Math.abs(b.sigma - Math.abs(c) * a.sigma) <= 1e-12 * Math.max(1, b.sigma)
      }),
    )
  })

  it('relative uncertainties of a product of powers add in quadrature, weighted by the powers', () => {
    fc.assert(
      fc.property(finite(0.5, 5), finite(0.5, 5), finite(0, 0.1), finite(0, 0.1), fc.integer({ min: -3, max: 3 }), fc.integer({ min: -3, max: 3 }), (a, b, ra, rb, m, n) => {
        const r = ok(propagate(parseExpression(`a^(${m}) b^(${n})`), [{ name: 'a', value: a, sigma: ra * a }, { name: 'b', value: b, sigma: rb * b }]))
        const rel = Math.sqrt((m * ra) ** 2 + (n * rb) ** 2)
        return Math.abs(r.sigma / Math.abs(r.value) - rel) <= 1e-12 * Math.max(1, rel)
      }),
      { numRuns: 300 },
    )
  })
})

describe('terms and edge cases', () => {
  it('shares of the variance add to one', () => {
    const r = ok(propagate(...(Object.values(example('pendulum-20')) as [never, never])))
    expect(r.terms.reduce((s, t) => s + t.share, 0)).toBeCloseTo(1, 12)
    expect(r.terms.map((t) => t.name)).toEqual(['L', 'T'])
  })

  it('an input with no uncertainty contributes exactly nothing', () => {
    const r = ok(propagate(parseExpression('v^2/g0'), [{ name: 'v', value: 3, sigma: 0.1 }, { name: 'g0', value: 9.81, sigma: 0 }]))
    expect(r.terms[1]!.contribution).toBe(0)
    expect(r.terms[1]!.share).toBe(0)
  })

  it('refuses a negative uncertainty and a missing input', () => {
    const e = parseExpression('a + b')
    expect(() => propagate(e, [{ name: 'a', value: 1, sigma: -1 }, { name: 'b', value: 1, sigma: 0 }])).toThrow(InputError)
    expect(() => propagate(e, [{ name: 'a', value: 1, sigma: 1 }])).toThrow(/value and an uncertainty for b/)
  })

  it('refuses a formula with no value at the measurements', () => {
    expect(() => propagate(parseExpression('1/x'), [{ name: 'x', value: 0, sigma: 0.1 }])).toThrow(/no finite value/)
  })

  it('says when the derivative does not exist', () => {
    const r = propagate(parseExpression('sqrt(x)'), [{ name: 'x', value: 0, sigma: 0.1 }])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toMatch(/derivative with respect to x does not exist/)
  })
})
