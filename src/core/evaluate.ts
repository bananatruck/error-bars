// Numeric evaluation: plain values, compiled closures for the Monte Carlo loop, and forward-mode
// automatic differentiation (dual numbers) for the partial derivatives used in the propagation.
// The symbolic derivative in symbolic.ts is for display; the numbers come from here, and a test
// holds the two to each other.

import type { FnName, Node } from './ast.ts'

export type Env = Readonly<Record<string, number>>

function applyFn(fn: FnName, x: number): number {
  switch (fn) {
    case 'sin':
      return Math.sin(x)
    case 'cos':
      return Math.cos(x)
    case 'tan':
      return Math.tan(x)
    case 'asin':
      return Math.asin(x)
    case 'acos':
      return Math.acos(x)
    case 'atan':
      return Math.atan(x)
    case 'sinh':
      return Math.sinh(x)
    case 'cosh':
      return Math.cosh(x)
    case 'tanh':
      return Math.tanh(x)
    case 'exp':
      return Math.exp(x)
    case 'ln':
      return Math.log(x)
    case 'log10':
      return Math.log10(x)
    case 'sqrt':
      return Math.sqrt(x)
    case 'abs':
      return Math.abs(x)
  }
}

/** The derivative of fn at x, or NaN where it does not exist (abs at 0). */
function fnDerivative(fn: FnName, x: number): number {
  switch (fn) {
    case 'sin':
      return Math.cos(x)
    case 'cos':
      return -Math.sin(x)
    case 'tan':
      return 1 / Math.cos(x) ** 2
    case 'asin':
      return 1 / Math.sqrt(1 - x * x)
    case 'acos':
      return -1 / Math.sqrt(1 - x * x)
    case 'atan':
      return 1 / (1 + x * x)
    case 'sinh':
      return Math.cosh(x)
    case 'cosh':
      return Math.sinh(x)
    case 'tanh':
      return 1 - Math.tanh(x) ** 2
    case 'exp':
      return Math.exp(x)
    case 'ln':
      return 1 / x
    case 'log10':
      return 1 / (x * Math.LN10)
    case 'sqrt':
      return 1 / (2 * Math.sqrt(x))
    case 'abs':
      return x === 0 ? Number.NaN : Math.sign(x)
  }
}

export function evaluate(node: Node, env: Env): number {
  switch (node.kind) {
    case 'num':
      return node.value
    case 'const':
      return Math.PI
    case 'var': {
      const x = env[node.name]
      if (x === undefined) throw new Error(`No value for ${node.name}`)
      return x
    }
    case 'neg':
      return -evaluate(node.arg, env)
    case 'add':
      return evaluate(node.left, env) + evaluate(node.right, env)
    case 'sub':
      return evaluate(node.left, env) - evaluate(node.right, env)
    case 'mul':
      return evaluate(node.left, env) * evaluate(node.right, env)
    case 'div':
      return evaluate(node.left, env) / evaluate(node.right, env)
    case 'pow':
      return evaluate(node.base, env) ** evaluate(node.exp, env)
    case 'call':
      return applyFn(node.fn, evaluate(node.arg, env))
  }
}

/** A closure that evaluates the expression with the variables read from an array, in the order of `names`. */
export function compile(node: Node, names: readonly string[]): (xs: ArrayLike<number>) => number {
  const build = (n: Node): ((xs: ArrayLike<number>) => number) => {
    switch (n.kind) {
      case 'num': {
        const c = n.value
        return () => c
      }
      case 'const':
        return () => Math.PI
      case 'var': {
        const k = names.indexOf(n.name)
        if (k === -1) throw new Error(`No value for ${n.name}`)
        return (xs) => xs[k]!
      }
      case 'neg': {
        const a = build(n.arg)
        return (xs) => -a(xs)
      }
      case 'add': {
        const a = build(n.left)
        const b = build(n.right)
        return (xs) => a(xs) + b(xs)
      }
      case 'sub': {
        const a = build(n.left)
        const b = build(n.right)
        return (xs) => a(xs) - b(xs)
      }
      case 'mul': {
        const a = build(n.left)
        const b = build(n.right)
        return (xs) => a(xs) * b(xs)
      }
      case 'div': {
        const a = build(n.left)
        const b = build(n.right)
        return (xs) => a(xs) / b(xs)
      }
      case 'pow': {
        const a = build(n.base)
        const b = build(n.exp)
        return (xs) => a(xs) ** b(xs)
      }
      case 'call': {
        const a = build(n.arg)
        const fn = n.fn
        return (xs) => applyFn(fn, a(xs))
      }
    }
  }
  return build(node)
}

interface Dual {
  v: number
  d: number
}

/** The value of the expression and its partial derivative with respect to `wrt`, by forward-mode differentiation. */
export function valueAndDerivative(node: Node, env: Env, wrt: string): Dual {
  const go = (n: Node): Dual => {
    switch (n.kind) {
      case 'num':
        return { v: n.value, d: 0 }
      case 'const':
        return { v: Math.PI, d: 0 }
      case 'var': {
        const x = env[n.name]
        if (x === undefined) throw new Error(`No value for ${n.name}`)
        return { v: x, d: n.name === wrt ? 1 : 0 }
      }
      case 'neg': {
        const a = go(n.arg)
        return { v: -a.v, d: -a.d }
      }
      case 'add': {
        const a = go(n.left)
        const b = go(n.right)
        return { v: a.v + b.v, d: a.d + b.d }
      }
      case 'sub': {
        const a = go(n.left)
        const b = go(n.right)
        return { v: a.v - b.v, d: a.d - b.d }
      }
      case 'mul': {
        const a = go(n.left)
        const b = go(n.right)
        return { v: a.v * b.v, d: a.d * b.v + a.v * b.d }
      }
      case 'div': {
        const a = go(n.left)
        const b = go(n.right)
        return { v: a.v / b.v, d: (a.d * b.v - a.v * b.d) / (b.v * b.v) }
      }
      case 'pow': {
        const a = go(n.base)
        const b = go(n.exp)
        const v = a.v ** b.v
        if (b.d === 0) {
          // Constant exponent: d(a^b) = b a^(b-1) a'. Written so that a = 0 with b >= 1 stays finite.
          return { v, d: a.d === 0 ? 0 : b.v * a.v ** (b.v - 1) * a.d }
        }
        // Variable exponent: d(a^b) = a^b (b' ln a + b a'/a), defined for a > 0.
        return { v, d: v * (b.d * Math.log(a.v) + (a.d === 0 ? 0 : (b.v * a.d) / a.v)) }
      }
      case 'call': {
        const a = go(n.arg)
        return { v: applyFn(n.fn, a.v), d: a.d === 0 ? 0 : fnDerivative(n.fn, a.v) * a.d }
      }
    }
  }
  return go(node)
}
