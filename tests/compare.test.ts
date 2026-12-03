import { describe, expect, it } from 'vitest'
import { parseExpression } from '../src/core/parse.ts'
import { propagate } from '../src/core/propagate.ts'
import { simulate, describe as describeSamples } from '../src/core/montecarlo.ts'
import { compare, RULE } from '../src/core/compare.ts'
import { EXAMPLES } from '../src/samples/examples.ts'
import { fromExample } from './helpers.ts'

describe('the disagreement rule on the bundled examples', () => {
  for (const e of EXAMPLES) {
    it(`${e.title}: ${e.expect} for several seeds`, () => {
      const { expr, inputs } = fromExample(e)
      const lin = propagate(expr, inputs)
      for (const seed of [20261218, 1, 2, 3, 4]) {
        expect(compare(lin, simulate(expr, inputs, 100_000, seed)).kind, `seed ${seed}`).toBe(e.expect)
      }
    })
  }

  it('the hand-timed pendulum warns for the reasons the page explains', () => {
    const { expr, inputs } = fromExample(EXAMPLES.find((e) => e.id === 'pendulum-1')!)
    const v = compare(propagate(expr, inputs), simulate(expr, inputs, 100_000, 20261218))
    expect(v.kind).toBe('disagree')
    if (v.kind === 'disagree') expect(v.reasons.map((r) => r.check)).toEqual(expect.arrayContaining(['width', 'shift', 'skew']))
  })

  it('the projectile at 45 degrees warns although the derivative method gives the angle no weight', () => {
    const { expr, inputs } = fromExample(EXAMPLES.find((e) => e.id === 'projectile')!)
    const lin = propagate(expr, inputs)
    if (!lin.ok) throw new Error(lin.reason)
    expect(lin.terms.find((t) => t.name === 'theta')!.share).toBeLessThan(1e-20)
    const v = compare(lin, simulate(expr, inputs, 100_000, 20261218))
    expect(v.kind).toBe('disagree')
  })
})

describe('the rule\'s limits sit well above the simulation\'s noise', () => {
  it('on an exactly linear formula, 200 seeds at 10,000 draws stay under 1/2.5 of every limit', () => {
    const expr = parseExpression('a + b')
    const inputs = [
      { name: 'a', value: 1, sigma: 1 },
      { name: 'b', value: 2, sigma: 0.5 },
    ]
    const lin = propagate(expr, inputs)
    if (!lin.ok) throw new Error(lin.reason)
    const worst = { width: 0, shift: 0, skew: 0, tails: 0 }
    for (let seed = 1; seed <= 200; seed++) {
      const mc = simulate(expr, inputs, RULE.minDraws, seed)
      expect(compare(lin, mc).kind).toBe('agree')
      worst.width = Math.max(worst.width, Math.abs(mc.sd / lin.sigma - 1))
      worst.shift = Math.max(worst.shift, Math.abs(mc.mean - lin.value) / lin.sigma)
      worst.skew = Math.max(worst.skew, Math.abs(mc.skewness))
      const h = mc.samples.length / 2
      const a = describeSamples(mc.samples.subarray(0, h)).sd
      const b = describeSamples(mc.samples.subarray(h)).sd
      worst.tails = Math.max(worst.tails, Math.abs(a - b) / Math.min(a, b))
    }
    expect(worst.width).toBeLessThan(RULE.width / 2.5)
    expect(worst.shift).toBeLessThan(RULE.shift / 2.5)
    expect(worst.skew).toBeLessThan(RULE.skew / 2.5)
    expect(worst.tails).toBeLessThan(RULE.tails / 2.5)
  })
})

describe('edge cases', () => {
  it('too few draws are not judged', () => {
    const expr = parseExpression('a')
    const inputs = [{ name: 'a', value: 1, sigma: 1 }]
    expect(compare(propagate(expr, inputs), simulate(expr, inputs, 1000, 1)).kind).toBe('too-few')
  })

  it('draws with no number make the two disagree', () => {
    const expr = parseExpression('sqrt(x)')
    const inputs = [{ name: 'x', value: 0.1, sigma: 0.1 }]
    const v = compare(propagate(expr, inputs), simulate(expr, inputs, 10_000, 1))
    expect(v.kind).toBe('disagree')
    if (v.kind === 'disagree') expect(v.reasons[0]!.check).toBe('undefined')
  })

  it('a zero derivative with a real spread disagrees', () => {
    const expr = parseExpression('x^2')
    const inputs = [{ name: 'x', value: 0, sigma: 0.1 }]
    const v = compare(propagate(expr, inputs), simulate(expr, inputs, 10_000, 1))
    expect(v.kind).toBe('disagree')
    if (v.kind === 'disagree') expect(v.reasons.map((r) => r.check)).toContain('width')
  })
})
