// Symbolic differentiation and a small simplifier, so the working can show each partial derivative
// the way a student would write it: d/dT of 4 pi^2 L / T^2 is -8 pi^2 L / T^3, not a quotient-rule mess.
// The simplifier is for display. The numbers in the propagation come from dual numbers (evaluate.ts),
// and tests check that the simplified derivative evaluates to the same value at many points.

import { type Node, num, PI, neg, add, sub, mul, div, pow, call, dependsOn } from './ast.ts'

/** The raw derivative of node with respect to x, before simplification. */
export function differentiate(node: Node, x: string): Node {
  if (!dependsOn(node, x)) return num(0)
  switch (node.kind) {
    case 'num':
    case 'const':
      return num(0)
    case 'var':
      return num(node.name === x ? 1 : 0)
    case 'neg':
      return neg(differentiate(node.arg, x))
    case 'add':
      return add(differentiate(node.left, x), differentiate(node.right, x))
    case 'sub':
      return sub(differentiate(node.left, x), differentiate(node.right, x))
    case 'mul':
      return add(mul(differentiate(node.left, x), node.right), mul(node.left, differentiate(node.right, x)))
    case 'div': {
      const { left: a, right: b } = node
      if (!dependsOn(b, x)) return div(differentiate(a, x), b)
      // (a/b)' = (a' b - a b') / b^2
      return div(sub(mul(differentiate(a, x), b), mul(a, differentiate(b, x))), pow(b, num(2)))
    }
    case 'pow': {
      const { base: a, exp: b } = node
      if (!dependsOn(b, x)) return mul(mul(b, pow(a, sub(b, num(1)))), differentiate(a, x))
      // a^b (b' ln a + b a' / a)
      return mul(node, add(mul(differentiate(b, x), call('ln', a)), div(mul(b, differentiate(a, x)), a)))
    }
    case 'call': {
      const a = node.arg
      const da = differentiate(a, x)
      const outer = ((): Node => {
        switch (node.fn) {
          case 'sin':
            return call('cos', a)
          case 'cos':
            return neg(call('sin', a))
          case 'tan':
            return div(num(1), pow(call('cos', a), num(2)))
          case 'asin':
            return div(num(1), call('sqrt', sub(num(1), pow(a, num(2)))))
          case 'acos':
            return neg(div(num(1), call('sqrt', sub(num(1), pow(a, num(2))))))
          case 'atan':
            return div(num(1), add(num(1), pow(a, num(2))))
          case 'sinh':
            return call('cosh', a)
          case 'cosh':
            return call('sinh', a)
          case 'tanh':
            return sub(num(1), pow(call('tanh', a), num(2)))
          case 'exp':
            return call('exp', a)
          case 'ln':
            return div(num(1), a)
          case 'log10':
            return div(num(1), mul(a, call('ln', num(10))))
          case 'sqrt':
            return div(num(1), mul(num(2), call('sqrt', a)))
          case 'abs':
            return div(a, call('abs', a))
        }
      })()
      return mul(outer, da)
    }
  }
}

// ---- Canonical sum-of-products form -------------------------------------------------------------

interface Factor {
  base: Node // a variable, pi, a function call, a sum, or a power with a symbolic exponent
  exp: number
}

interface Term {
  coeff: number
  factors: Factor[]
}

const key = (n: Node): string => toText(n)

function factorKey(fs: Factor[]): string {
  return fs
    .map((f) => `${key(f.base)}^${f.exp}`)
    .sort()
    .join('*')
}

function multiplyTerms(a: Term, b: Term): Term {
  const factors = a.factors.map((f) => ({ ...f }))
  for (const f of b.factors) {
    const same = factors.find((g) => key(g.base) === key(f.base))
    if (same) same.exp += f.exp
    else factors.push({ ...f })
  }
  return { coeff: a.coeff * b.coeff, factors: factors.filter((f) => f.exp !== 0) }
}

function combine(terms: Term[]): Term[] {
  const out: Term[] = []
  for (const t of terms) {
    if (t.coeff === 0) continue
    const k = factorKey(t.factors)
    const same = out.find((u) => factorKey(u.factors) === k)
    if (same) same.coeff += t.coeff
    else out.push({ coeff: t.coeff, factors: t.factors.map((f) => ({ ...f })) })
  }
  return out.filter((t) => t.coeff !== 0)
}

function opaque(base: Node, exp = 1): Term[] {
  return [{ coeff: 1, factors: [{ base, exp }] }]
}

function toSum(node: Node, order: readonly string[]): Term[] {
  switch (node.kind) {
    case 'num':
      return node.value === 0 ? [] : [{ coeff: node.value, factors: [] }]
    case 'const':
    case 'var':
      return opaque(node)
    case 'neg':
      return toSum(node.arg, order).map((t) => ({ ...t, coeff: -t.coeff }))
    case 'add':
      return combine([...toSum(node.left, order), ...toSum(node.right, order)])
    case 'sub':
      return combine([...toSum(node.left, order), ...toSum(node.right, order).map((t) => ({ ...t, coeff: -t.coeff }))])
    case 'mul':
      return multiplySums(toSum(node.left, order), toSum(node.right, order), order)
    case 'div': {
      const den = toSum(node.right, order)
      return multiplySums(toSum(node.left, order), powerOfSum(den, -1, order), order)
    }
    case 'pow': {
      const exp = toSum(node.exp, order)
      const base = toSum(node.base, order)
      if (exp.length === 0) return [{ coeff: 1, factors: [] }] // a^0 = 1
      if (exp.length === 1 && exp[0]!.factors.length === 0) return powerOfSum(base, exp[0]!.coeff, order)
      return opaque(pow(fromSum(base, order), fromSum(exp, order)))
    }
    case 'call': {
      const arg = toSum(node.arg, order)
      const argNode = fromSum(arg, order)
      if (arg.length === 0 || (arg.length === 1 && arg[0]!.factors.length === 0)) {
        const value = evaluateConstantCall(node.fn, arg.length === 0 ? 0 : arg[0]!.coeff)
        if (Number.isFinite(value) && Number.isInteger(value)) return value === 0 ? [] : [{ coeff: value, factors: [] }]
      }
      return opaque(call(node.fn, argNode))
    }
  }
}

function evaluateConstantCall(fn: string, x: number): number {
  // Only exact integer results are folded (cos 0 = 1, ln 1 = 0); anything else stays symbolic.
  const table: Record<string, (x: number) => number> = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    exp: Math.exp,
    ln: Math.log,
    sqrt: Math.sqrt,
    abs: Math.abs,
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    atan: Math.atan,
    asin: Math.asin,
  }
  const f = table[fn]
  if (!f) return Number.NaN
  if (fn === 'sqrt' && !Number.isInteger(Math.sqrt(x))) return Number.NaN
  if (fn !== 'sqrt' && fn !== 'abs' && x !== 0 && !(fn === 'ln' && x === 1)) return Number.NaN
  return f(x)
}

function multiplySums(a: Term[], b: Term[], order: readonly string[]): Term[] {
  if (a.length === 0 || b.length === 0) return []
  if (a.length === 1 || b.length === 1) {
    const out: Term[] = []
    for (const s of a) for (const t of b) out.push(multiplyTerms(s, t))
    return combine(out)
  }
  // Two sums: keep them as factors rather than expanding, which reads better in the working.
  return multiplySums(asFactor(a, order), asFactor(b, order), order)
}

function asFactor(s: Term[], order: readonly string[]): Term[] {
  return opaque(fromSum(s, order))
}

function powerOfSum(s: Term[], n: number, order: readonly string[]): Term[] {
  if (s.length === 0) return n > 0 ? [] : [{ coeff: n === 0 ? 1 : Number.NaN, factors: [] }]
  if (s.length === 1) {
    const t = s[0]!
    // (c x^a)^n = c^n x^(a n) holds for every real x when n is an integer, and when each a is 1
    // (x^n is then exactly what was written). Otherwise keep the power as written.
    const safe = Number.isInteger(n) || t.factors.every((f) => f.exp === 1)
    if (safe && (t.coeff > 0 || Number.isInteger(n))) {
      return [{ coeff: t.coeff ** n, factors: t.factors.map((f) => ({ base: f.base, exp: f.exp * n })) }]
    }
  }
  return opaque(fromSum(s, order), n)
}

// ---- Back to a tree, in the order a student would write it --------------------------------------

/** p/q with q <= 360 when x is such a fraction, so 0.5 prints as 1/2 and 2/180 as 1/90. */
export function asFraction(x: number): [number, number] | undefined {
  for (let q = 1; q <= 360; q++) {
    const p = Math.round(x * q)
    if (Math.abs(p / q - x) <= 1e-12 * Math.max(1, Math.abs(x))) return [p, q]
  }
  return undefined
}

function factorRank(f: Factor, order: readonly string[]): number {
  if (f.base.kind === 'const') return -1
  if (f.base.kind === 'var') {
    const i = order.indexOf(f.base.name)
    return i === -1 ? order.length : i
  }
  return order.length + 1
}

function powerNode(base: Node, exp: number): Node {
  if (exp === 1) return base
  if (exp === 0.5) return call('sqrt', base)
  return pow(base, num(exp))
}

function product(nodes: Node[]): Node | undefined {
  return nodes.reduce<Node | undefined>((acc, n) => (acc ? mul(acc, n) : n), undefined)
}

function termNode(t: Term, order: readonly string[]): { node: Node; negative: boolean } {
  const fs = [...t.factors].sort((a, b) => factorRank(a, order) - factorRank(b, order) || key(a.base).localeCompare(key(b.base)))
  const top = fs.filter((f) => f.exp > 0).map((f) => powerNode(f.base, f.exp))
  const bottom = fs.filter((f) => f.exp < 0).map((f) => powerNode(f.base, -f.exp))
  const c = Math.abs(t.coeff)
  const frac = asFraction(c)
  let cTop = c
  let cBottom = 1
  if (frac) [cTop, cBottom] = frac
  if (cTop !== 1 || top.length === 0) top.unshift(num(cTop))
  if (cBottom !== 1) bottom.unshift(num(cBottom))
  const n = product(top)!
  const d = product(bottom)
  return { node: d ? div(n, d) : n, negative: t.coeff < 0 }
}

function fromSum(terms: Term[], order: readonly string[]): Node {
  if (terms.length === 0) return num(0)
  // Positive terms first so a sum does not start with a minus sign when it need not.
  const sorted = [...terms].sort((a, b) => Number(a.coeff < 0) - Number(b.coeff < 0))
  let out: Node | undefined
  for (const t of sorted) {
    const { node, negative } = termNode(t, order)
    if (!out) out = negative ? neg(node) : node
    else out = negative ? sub(out, node) : add(out, node)
  }
  return out!
}

/** A simpler tree with the same value wherever the original is defined. */
export function simplify(node: Node, order: readonly string[] = []): Node {
  return fromSum(toSum(node, order), order)
}

export function partialDerivative(node: Node, x: string, order: readonly string[] = []): Node {
  return simplify(differentiate(node, x), order)
}

// ---- Plain text, for copying into a report and for tests ----------------------------------------

const PREC: Record<Node['kind'], number> = {
  add: 1,
  sub: 1,
  mul: 2,
  div: 2,
  neg: 3,
  pow: 4,
  call: 5,
  num: 5,
  const: 5,
  var: 5,
}

function numberText(x: number): string {
  return Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(12)))
}

export function toText(node: Node): string {
  const wrap = (n: Node, min: number): string => (PREC[n.kind] < min ? `(${toText(n)})` : toText(n))
  switch (node.kind) {
    case 'num':
      return numberText(node.value)
    case 'const':
      return 'pi'
    case 'var':
      return node.name
    case 'neg':
      // -(a*b) and -(a/b) read the same without brackets; a sum keeps them.
      return `-${wrap(node.arg, 2)}`
    case 'add':
      return `${toText(node.left)} + ${wrap(node.right, 2)}`
    case 'sub':
      return `${toText(node.left)} - ${wrap(node.right, 2)}`
    case 'mul':
      return `${wrap(node.left, 2)}*${wrap(node.right, 3)}`
    case 'div':
      return `${wrap(node.left, 2)}/${wrap(node.right, 3)}`
    case 'pow': {
      const e = node.exp.kind === 'num' && node.exp.value < 0 ? `(${toText(node.exp)})` : wrap(node.exp, 4)
      const b = node.base.kind === 'num' && node.base.value < 0 ? `(${toText(node.base)})` : wrap(node.base, 5)
      return `${b}^${e}`
    }
    case 'call':
      return `${node.fn}(${toText(node.arg)})`
  }
}

export { PI }
