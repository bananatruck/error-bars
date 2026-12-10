// The propagation written out term by term, the way a careful student would set it out in a report.

import type { ReactNode } from 'react'
import type { Linear } from '../core/propagate.ts'
import { MathView, Partial, Num, VarName } from './MathView.tsx'
import { toText } from '../core/symbolic.ts'

export function Working({ name, linear }: { name: string; linear: Linear }): ReactNode {
  const scale = linear.ok ? linear.sigma : 0
  // A contribution that is zero to floating-point rounding (cos 90° evaluates to 6e-17) is written as 0.
  const tiny = (x: number): boolean => Math.abs(x) <= 1e-12 * Math.max(scale, Math.abs(linear.value), 1e-300)
  return (
    <div className="working">
      <ol className="terms">
        {linear.terms.map((t) => (
          <li key={t.name} className="term">
            <div className="term-eq">
              <Partial of={name} by={t.name} />
              {t.symbolic ? (
                <>
                  <span className="m-bin">=</span>
                  <MathView node={t.symbolic} label={`partial derivative of ${name} with respect to ${t.name} is ${toText(t.symbolic)}`} />
                </>
              ) : null}
              <span className="m-bin">=</span>
              {tiny(t.derivative) ? <span className="m-n">0</span> : <Num x={t.derivative} />}
            </div>
            <div className="term-contrib">
              {t.sigma === 0 ? (
                <span className="term-exact">
                  <VarName name={t.name} /> has no uncertainty, so it adds nothing.
                </span>
              ) : (
                <>
                  <span className="term-times">
                    <span className="m-op">|</span>
                    <Partial of={name} by={t.name} />
                    <span className="m-op">|</span>σ<sub><VarName name={t.name} /></sub>
                    <span className="m-bin">=</span>
                    {tiny(t.derivative) ? '0' : <Num x={Math.abs(t.derivative)} />}
                    <span className="m-bin">×</span>
                    <Num x={t.sigma} />
                    <span className="m-bin">=</span>
                  </span>
                  <span className="term-value">{tiny(t.contribution) ? '0' : <Num x={Math.abs(t.contribution)} />}</span>
                  <span className="share" title="This input's share of the squared uncertainty">
                    <span className="share-bar" style={{ width: `${Math.max(0, Math.min(100, t.share * 100))}%` }} />
                  </span>
                  <span className="share-text">{Math.round(t.share * 100)}% of the variance</span>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {linear.ok ? (
        <div className="term-total">
          σ<sub><VarName name={name} /></sub> = √(
          {linear.terms
            .filter((t) => t.sigma > 0)
            .map((t, i) => (
              <span key={t.name}>
                {i > 0 ? <span className="m-bin">+</span> : null}
                {tiny(t.contribution) ? '0' : <Num x={Math.abs(t.contribution)} />}
                <sup>2</sup>
              </span>
            ))}
          ) = <Num x={linear.sigma} />
        </div>
      ) : (
        <p className="term-total is-bad">{linear.reason}</p>
      )}
    </div>
  )
}
