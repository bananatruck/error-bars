import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { parseExpression } from '../src/core/parse.ts'
import { partialDerivative, simplify, toText, asFraction } from '../src/core/symbolic.ts'
import { evaluate, valueAndDerivative } from '../src/core/evaluate.ts'
import { type Node, add, sub, mul, div, pow, num, call, v, neg } from '../src/core/ast.ts'

const d = (src: string, x: string, order: string[] = []): string => toText(partialDerivative(parseExpression(src), x, order))

describe('partial derivatives as a student writes them', () => {
  it('pendulum: g = 4 pi^2 L / T^2', () => {
    expect(d('4 pi^2 L / T^2', 'L', ['L', 'T'])).toBe('4*pi^2/T^2')
    expect(d('4 pi^2 L / T^2', 'T', ['L', 'T'])).toBe('-8*pi^2*L/T^3')
  })

  it('UBC falling object: g = 2y/t^2 gives the handout\'s equations (6) and (7)', () => {
    expect(d('2 y / t^2', 'y')).toBe('2/t^2')
    expect(d('2 y / t^2', 't')).toBe('-4*y/t^3')
  })

  it('a square counts the variable once', () => {
    expect(d('A * A', 'A')).toBe('2*A')
    expect(d('A^2', 'A')).toBe('2*A')
  })

  it('keeps fractions as fractions', () => {
    expect(d('1/2 m v^2', 'm', ['m', 'v'])).toBe('v^2/2')
    expect(d('sqrt(L)', 'L')).toBe('1/(2*sqrt(L))')
    expect(asFraction(2 / 180)).toEqual([1, 90])
    expect(asFraction(0.962)).toBeUndefined()
  })

  it('handles functions', () => {
    expect(d('sin(a)/sin(b)', 'a')).toBe('cos(a)/sin(b)')
    expect(d('ln(x)', 'x')).toBe('1/x')
    expect(d('exp(-k t)', 't', ['k', 't'])).toBe('-k*exp(-k*t)')
  })

  it('a constant term vanishes', () => {
    expect(d('a + 3', 'b')).toBe('0')
  })
})

// Random formulas built only from operations that are defined everywhere on [-2, 2].
const leaf = fc.oneof(fc.constant(v('x')), fc.constant(v('y')), fc.integer({ min: 1, max: 5 }).map(num))
const exprArb: fc.Arbitrary<Node> = fc.letrec<{ e: Node }>((tie) => ({
  e: fc.oneof(
    { depthSize: 'small', withCrossShrink: true },
    leaf,
    fc.tuple(tie('e'), tie('e')).map(([a, b]) => add(a, b)),
    fc.tuple(tie('e'), tie('e')).map(([a, b]) => sub(a, b)),
    fc.tuple(tie('e'), tie('e')).map(([a, b]) => mul(a, b)),
    fc.tuple(tie('e'), tie('e')).map(([a, b]) => div(a, add(num(1), pow(b, num(2))))),
    fc.tuple(tie('e'), fc.integer({ min: 2, max: 3 })).map(([a, n]) => pow(a, num(n))),
    tie('e').map((a) => call('sin', a)),
    tie('e').map((a) => call('cos', a)),
    tie('e').map((a) => neg(a)),
    tie('e').map((a) => call('sqrt', add(num(1), pow(a, num(2))))),
    tie('e').map((a) => call('ln', add(num(2), call('sin', a)))),
  ),
})).e
const point = fc.record({ x: fc.double({ min: -2, max: 2, noNaN: true }), y: fc.double({ min: -2, max: 2, noNaN: true }) })

function near(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
}

describe('properties', () => {
  it('simplifying never changes the value', () => {
    fc.assert(
      fc.property(exprArb, point, (e, env) => near(evaluate(simplify(e), env), evaluate(e, env), 1e-9)),
      { numRuns: 400 },
    )
  })

  it('the simplified symbolic derivative equals the dual-number derivative', () => {
    fc.assert(
      fc.property(exprArb, point, (e, env) => {
        const dual = valueAndDerivative(e, env, 'x').d
        const sym = evaluate(partialDerivative(e, 'x'), env)
        return near(sym, dual, 1e-8)
      }),
      { numRuns: 400 },
    )
  })

  it('the dual-number derivative matches a central finite difference', () => {
    fc.assert(
      fc.property(exprArb, point, (e, env) => {
        const h = 1e-5
        const fd = (evaluate(e, { ...env, x: env.x + h }) - evaluate(e, { ...env, x: env.x - h })) / (2 * h)
        const dual = valueAndDerivative(e, env, 'x').d
        // Finite differences lose digits; this is a sanity check of the dual numbers, not of the display.
        return near(fd, dual, 1e-4) || Math.abs(fd - dual) < 1e-4 * (1 + Math.abs(evaluate(e, env)))
      }),
      { numRuns: 300 },
    )
  })
})
