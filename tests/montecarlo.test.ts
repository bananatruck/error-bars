import { describe, expect, it } from 'vitest'
import { parseExpression } from '../src/core/parse.ts'
import { createNormal, createRng, simulate, quantile } from '../src/core/montecarlo.ts'

describe('random numbers', () => {
  it('xoshiro128** is reproducible from its seed and differs between seeds', () => {
    const a = createRng(42)
    const b = createRng(42)
    const c = createRng(43)
    const xs = Array.from({ length: 5 }, () => a())
    expect(Array.from({ length: 5 }, () => b())).toEqual(xs)
    expect(Array.from({ length: 5 }, () => c())).not.toEqual(xs)
    for (const x of xs) expect(Number.isInteger(x) && x >= 0 && x < 2 ** 32).toBe(true)
  })

  it('normal draws have mean 0, variance 1, skewness 0 and the 68% rule, within sampling error', () => {
    const n = 200_000
    const z = createNormal(7)
    const xs = new Float64Array(n)
    for (let i = 0; i < n; i++) xs[i] = z()
    const mean = xs.reduce((s, x) => s + x, 0) / n
    const variance = xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)
    const skew = xs.reduce((s, x) => s + (x - mean) ** 3, 0) / n / variance ** 1.5
    const within = xs.filter((x) => Math.abs(x) < 1).length / n
    // Standard errors at n = 200,000: mean 0.0022, variance 0.0032, skewness 0.0055, fraction 0.001. Limits are 5 of them.
    expect(Math.abs(mean)).toBeLessThan(0.011)
    expect(Math.abs(variance - 1)).toBeLessThan(0.016)
    expect(Math.abs(skew)).toBeLessThan(0.028)
    expect(Math.abs(within - 0.6827)).toBeLessThan(0.005)
  })
})

describe('simulate', () => {
  const pendulum = parseExpression('4 pi^2 L / T^2')
  const inputs = [
    { name: 'L', value: 0.962, sigma: 0.002 },
    { name: 'T', value: 1.968, sigma: 0.005 },
  ]

  it('is reproducible: the same seed gives the same draws and numbers', () => {
    const a = simulate(pendulum, inputs, 20_000, 20261218)
    const b = simulate(pendulum, inputs, 20_000, 20261218)
    expect(Array.from(a.samples)).toEqual(Array.from(b.samples))
    expect(a.sd).toBe(b.sd)
    expect(simulate(pendulum, inputs, 20_000, 1).sd).not.toBe(a.sd)
  })

  it('on a linear formula the simulated spread matches the analytic one', () => {
    const r = simulate(parseExpression('3 a - 2 b + 1'), [
      { name: 'a', value: 2, sigma: 0.5 },
      { name: 'b', value: -1, sigma: 0.25 },
    ], 100_000, 11)
    const analytic = Math.sqrt((3 * 0.5) ** 2 + (2 * 0.25) ** 2)
    expect(Math.abs(r.sd / analytic - 1)).toBeLessThan(0.01)
    expect(Math.abs(r.mean - 9)).toBeLessThan(0.02)
  })

  it('an input with zero uncertainty stays at its value', () => {
    const r = simulate(parseExpression('a + b'), [
      { name: 'a', value: 2, sigma: 0 },
      { name: 'b', value: 5, sigma: 0 },
    ], 100, 1)
    expect(new Set(r.samples).size).toBe(1)
    expect(r.sd).toBe(0)
  })

  it('counts draws that give no number', () => {
    const r = simulate(parseExpression('sqrt(x)'), [{ name: 'x', value: 0.1, sigma: 0.1 }], 10_000, 3)
    // P(x < 0) = P(z < -1) = 15.9%.
    expect(r.nonFinite / r.draws).toBeGreaterThan(0.14)
    expect(r.nonFinite / r.draws).toBeLessThan(0.18)
    expect(r.finite + r.nonFinite).toBe(10_000)
  })

  it('refuses a draw count below 2', () => {
    expect(() => simulate(pendulum, inputs, 1, 1)).toThrow(/at least 2/)
  })
})

describe('quantile', () => {
  it('interpolates between order statistics', () => {
    const xs = Float64Array.from([1, 2, 3, 4])
    expect(quantile(xs, 0)).toBe(1)
    expect(quantile(xs, 1)).toBe(4)
    expect(quantile(xs, 0.5)).toBe(2.5)
  })
})
