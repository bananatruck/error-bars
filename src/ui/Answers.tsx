// The centre of the product: the derivative answer and the simulated answer side by side, and the verdict.

import type { ReactNode } from 'react'
import type { Calculation, CalcState } from '../core/calculate.ts'
import { unrounded } from '../core/rounding.ts'
import { ResultLine } from './Result.tsx'
import { VarName } from './MathView.tsx'

type Done = Extract<Calculation, { ok: true }>

export function Answers({ calc, state, raw, compact = false }: { calc: Done; state: CalcState; raw: boolean; compact?: boolean }): ReactNode {
  const { linear, mc, verdict } = calc
  const disagree = verdict.kind === 'disagree'
  // In the hero the answers sit straight under the page's main heading.
  const Title = compact ? 'h2' : 'h3'
  const biggest = linear.terms.reduce((a, b) => (b.share > a.share ? b : a), linear.terms[0]!)
  return (
    <div className={`answers${disagree ? ' is-disagree' : ''}${compact ? ' is-compact' : ''}`}>
      <div className="answer">
        <Title className="answer-title">By derivatives</Title>
        <p className="answer-how">{compact ? 'Linear propagation' : 'Linear propagation, each term below'}</p>
        <p className="answer-value">
          {linear.ok && calc.linearRounded ? (
            <ResultLine name={calc.name} r={calc.linearRounded} value={linear.value} sigma={linear.sigma} unit={state.unit} raw={raw} />
          ) : (
            <span className="answer-none">No linear answer</span>
          )}
        </p>
      </div>
      <div className="answer">
        <Title className="answer-title">By simulation</Title>
        <p className="answer-how">
          {mc.draws.toLocaleString('en-US')} draws, seed {mc.seed}
        </p>
        <p className="answer-value">
          {calc.mcRounded ? (
            <ResultLine name={calc.name} r={calc.mcRounded} value={mc.mean} sigma={mc.sd} unit={state.unit} raw={raw} />
          ) : (
            <span className="answer-none">No draw gave a number</span>
          )}
        </p>
        {Number.isFinite(mc.low) ? (
          <p className="answer-range">
            Central 68% of draws: {unrounded(mc.low).replace('-', '−')} to {unrounded(mc.high).replace('-', '−')}
          </p>
        ) : null}
      </div>
      <div className="verdict" role="status" aria-live="polite">
        {verdict.kind === 'agree' ? (
          <>
            <p className="verdict-head">The two agree.</p>
            {compact ? null : (
              <p className="verdict-body">
                The formula is close enough to a straight line over your uncertainties, so the derivative answer is safe to report.
              </p>
            )}
          </>
        ) : verdict.kind === 'too-few' ? (
          <p className="verdict-head">{verdict.text}</p>
        ) : (
          <>
            <p className="verdict-head">These two disagree.</p>
            <ul className="verdict-reasons">
              {(compact ? verdict.reasons.slice(0, 2) : verdict.reasons).map((r) => (
                <li key={r.check}>{r.text}</li>
              ))}
            </ul>
            {compact ? null : (
              <p className="verdict-body">
                The derivative answer is not safe here. Report the simulated range instead, or measure the largest source again:{' '}
                <VarName name={biggest.name} /> gives {Math.round(biggest.share * 100)}% of the variance.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
