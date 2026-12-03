// Typesets an expression tree with plain HTML and CSS: stacked fractions, raised exponents, a radical
// with an overbar, italic variables. No maths library, so nothing extra is downloaded.

import type { ReactNode } from 'react'
import type { Node } from '../core/ast.ts'
import { asFraction } from '../core/symbolic.ts'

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

const GREEK: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  omega: 'ω',
  phi: 'φ',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
}

/** A variable name as it is written: theta as θ, x0 or x_0 with a subscript 0. */
export function VarName({ name }: { name: string }): ReactNode {
  const m = /^([\p{L}]+?)_?(\d+|[\p{L}]+)?$/u.exec(name)
  const head = m?.[1] ?? name
  const sub = m?.[2]
  const shown = GREEK[head] ?? head
  if (sub && (/^\d+$/.test(sub) || name.includes('_'))) {
    return (
      <span className="m-var">
        {shown}
        <sub>{sub}</sub>
      </span>
    )
  }
  return <span className="m-var">{GREEK[name] ?? name}</span>
}

function numberText(x: number): string {
  if (Number.isInteger(x) && Math.abs(x) < 1e6) return String(x)
  return String(Number(x.toPrecision(6)))
}

function Paren({ children }: { children: ReactNode }): ReactNode {
  return (
    <span className="m-paren">
      <span aria-hidden="true">(</span>
      {children}
      <span aria-hidden="true">)</span>
    </span>
  )
}

function render(node: Node, key?: string | number): ReactNode {
  const wrap = (n: Node, min: number): ReactNode => (PREC[n.kind] < min ? <Paren>{render(n)}</Paren> : render(n))
  switch (node.kind) {
    case 'num': {
      const f = asFraction(node.value)
      if (f && f[1] !== 1 && Math.abs(f[0]) < 1000) {
        return (
          <span className="m-frac" key={key}>
            <span className="m-num">{f[0]}</span>
            <span className="m-den">{f[1]}</span>
          </span>
        )
      }
      return (
        <span className="m-n" key={key}>
          {numberText(node.value)}
        </span>
      )
    }
    case 'const':
      return (
        <span className="m-const" key={key}>
          π
        </span>
      )
    case 'var':
      return <VarName name={node.name} key={key} />
    case 'neg':
      return (
        <span key={key}>
          <span className="m-op">−</span>
          {wrap(node.arg, 2)}
        </span>
      )
    case 'add':
    case 'sub':
      return (
        <span key={key}>
          {render(node.left)}
          <span className="m-bin">{node.kind === 'add' ? '+' : '−'}</span>
          {wrap(node.right, 2)}
        </span>
      )
    case 'mul': {
      // Numbers side by side need a dot; anything else is written next to each other.
      const dot = node.right.kind === 'num' || (node.left.kind === 'num' && node.right.kind === 'neg')
      return (
        <span key={key}>
          {wrap(node.left, 2)}
          {dot ? <span className="m-bin">·</span> : <span className="m-thin" />}
          {wrap(node.right, 3)}
        </span>
      )
    }
    case 'div':
      return (
        <span className="m-frac" key={key}>
          <span className="m-num">{render(node.left)}</span>
          <span className="m-den">{render(node.right)}</span>
        </span>
      )
    case 'pow': {
      const base =
        PREC[node.base.kind] < 5 || node.base.kind === 'call' || (node.base.kind === 'num' && node.base.value < 0) ? <Paren>{render(node.base)}</Paren> : render(node.base)
      return (
        <span key={key}>
          {base}
          <sup className="m-sup">{render(node.exp)}</sup>
        </span>
      )
    }
    case 'call':
      if (node.fn === 'sqrt') {
        return (
          <span className="m-sqrt" key={key}>
            <span className="m-radical" aria-hidden="true">
              √
            </span>
            <span className="m-radicand">{render(node.arg)}</span>
          </span>
        )
      }
      if (node.fn === 'abs') {
        return (
          <span key={key}>
            <span className="m-op">|</span>
            {render(node.arg)}
            <span className="m-op">|</span>
          </span>
        )
      }
      return (
        <span key={key}>
          <span className="m-fn">{node.fn === 'log10' ? 'log₁₀' : node.fn}</span>
          <Paren>{render(node.arg)}</Paren>
        </span>
      )
  }
}

/** An expression typeset for reading; `label` is what a screen reader hears. */
export function MathView({ node, label }: { node: Node; label: string }): ReactNode {
  return (
    <span className="math" role="math" aria-label={label}>
      <span aria-hidden="true">{render(node)}</span>
    </span>
  )
}

/** ∂f/∂x as a stacked fraction. */
export function Partial({ of, by }: { of: string; by: string }): ReactNode {
  return (
    <span className="m-frac m-partial" aria-hidden="true">
      <span className="m-num">
        ∂<VarName name={of} />
      </span>
      <span className="m-den">
        ∂<VarName name={by} />
      </span>
    </span>
  )
}

/** A number to `digits` significant figures, with a raised power of ten when it is very large or small. */
export function Num({ x, digits = 4 }: { x: number; digits?: number }): ReactNode {
  if (!Number.isFinite(x)) return <span className="m-n">{Number.isNaN(x) ? 'undefined' : x > 0 ? '∞' : '−∞'}</span>
  if (x === 0) return <span className="m-n">0</span>
  const e = Math.floor(Math.log10(Math.abs(x)))
  if (e >= 5 || e <= -4) {
    const mant = Number((x / 10 ** e).toPrecision(digits))
    return (
      <span className="m-n">
        {String(mant).replace('-', '−')} × 10<sup>{String(e).replace('-', '−')}</sup>
      </span>
    )
  }
  return <span className="m-n">{String(Number(x.toPrecision(digits))).replace('-', '−')}</span>
}
