import { describe, expect, it } from 'vitest'
import { parseFormula, parseExpression, ParseError } from '../src/core/parse.ts'
import { toText } from '../src/core/symbolic.ts'
import { variables } from '../src/core/ast.ts'

const text = (s: string): string => toText(parseExpression(s))

describe('parser', () => {
  it('reads the pendulum formula as a student types it', () => {
    const f = parseFormula('g = 4 pi^2 L / T^2')
    expect(f.name).toBe('g')
    expect(toText(f.expr)).toBe('4*pi^2*L/T^2')
    expect(variables(f.expr)).toEqual(['L', 'T'])
  })

  it('accepts the same formula with symbols copied from a handout', () => {
    expect(text('4π²L/T²')).toBe('4*pi^2*L/T^2')
    expect(text('4·π^2×L ÷ T**2')).toBe('4*pi^2*L/T^2')
    expect(text('x⁻¹')).toBe('x^(-1)')
  })

  it('follows the usual precedence', () => {
    expect(text('-x^2')).toBe('-x^2')
    expect(parseExpression('-x^2')).toEqual({ kind: 'neg', arg: { kind: 'pow', base: { kind: 'var', name: 'x' }, exp: { kind: 'num', value: 2 } } })
    expect(text('a^b^c')).toBe('a^b^c')
    expect(parseExpression('a^b^c')).toMatchObject({ kind: 'pow', exp: { kind: 'pow' } })
    expect(text('1/2 x')).toBe('1/2*x')
    expect(text('a - b - c')).toBe('a - b - c')
    expect(parseExpression('a - b - c')).toMatchObject({ kind: 'sub', left: { kind: 'sub' } })
    expect(text('T^-2')).toBe('T^(-2)')
    expect(text('2(a + b)')).toBe('2*(a + b)')
  })

  it('reads numbers in scientific notation and Greek names', () => {
    expect(parseExpression('1.6e-19 q')).toMatchObject({ kind: 'mul', left: { kind: 'num', value: 1.6e-19 } })
    expect(variables(parseExpression('sin(θ) + θ_0'))).toEqual(['θ', 'θ_0'])
  })

  it('reads functions only with brackets', () => {
    expect(text('sqrt(L/g)')).toBe('sqrt(L/g)')
    expect(() => parseExpression('sin x')).toThrow(/sin\( \) with brackets/)
  })

  it('refuses the ambiguous log', () => {
    expect(() => parseExpression('log(x)')).toThrow(/ln\( \).*log10\( \)/)
  })

  it('points at the place of an error', () => {
    const cases: [string, RegExp, number][] = [
      ['(a + b', /never closed/, 0],
      ['a + b)', /no matching/, 5],
      ['2 3', /Two numbers/, 2],
      ['a + ', /ends too early/, 4],
      ['a $ b', /character "\$"/, 2],
      ['a = b = c', /only one "="/, 6],
      ['2 = x', /single name/, 2],
      ['pi = x', /built-in/, 0],
    ]
    for (const [src, msg, pos] of cases) {
      let err: unknown
      try {
        parseFormula(src)
      } catch (e) {
        err = e
      }
      expect(err, src).toBeInstanceOf(ParseError)
      expect((err as ParseError).message, src).toMatch(msg)
      expect((err as ParseError).position, src).toBe(pos)
    }
  })

  it('asks for a formula when the box is empty', () => {
    expect(() => parseFormula('   ')).toThrow(/Type a formula/)
  })
})
