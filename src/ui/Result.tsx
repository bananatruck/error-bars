import type { ReactNode } from 'react'
import type { Rounded } from '../core/rounding.ts'
import { unrounded } from '../core/rounding.ts'
import { VarName } from './MathView.tsx'

const minus = (s: string): string => s.replace('-', '−')

/** "g = 9.81 ± 0.05 m/s²", or the unrounded numbers when asked. */
export function ResultLine(props: { name: string; r: Rounded; value: number; sigma: number; unit: string; raw: boolean }): ReactNode {
  const { name, r, value, sigma, unit, raw } = props
  const body = raw ? (
    <>
      {minus(unrounded(value))} ± {unrounded(sigma)}
    </>
  ) : r.exponent === undefined ? (
    <>
      {minus(r.value)} ± {r.sigma}
    </>
  ) : (
    <>
      ({minus(r.value)} ± {r.sigma}) × 10<sup>{minus(String(r.exponent))}</sup>
    </>
  )
  return (
    <span className="result-line">
      <VarName name={name} /> = <span className="result-num">{body}</span>
      {unit ? <span className="result-unit"> {unit}</span> : null}
    </span>
  )
}
