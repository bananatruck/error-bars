// The live product in the hero: the same calculation the calculator runs, switching between the
// pendulum timed over 20 swings and the one timed over a single swing, with a pause control.
// Under prefers-reduced-motion it does not switch by itself.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { calculate } from '../core/calculate.ts'
import { parseFormula } from '../core/parse.ts'
import { EXAMPLES } from '../samples/examples.ts'
import { Answers } from './Answers.tsx'
import { Histogram, reducedMotion } from './Histogram.tsx'
import { MathView, VarName } from './MathView.tsx'
import { stateFor, ExampleBadge } from './Workbench.tsx'

const IDS = ['pendulum-20', 'pendulum-1'] as const
const LABELS: Record<(typeof IDS)[number], string> = { 'pendulum-20': '20 swings timed', 'pendulum-1': 'One swing timed' }
const PERIOD_MS = 7000

export function HeroDemo(): ReactNode {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !reducedMotion())
  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % IDS.length), PERIOD_MS)
    return () => window.clearTimeout(t)
  }, [playing, index])

  const example = EXAMPLES.find((e) => e.id === IDS[index])!
  const state = useMemo(() => stateFor(example), [example])
  const calc = useMemo(() => calculate(state), [state])
  const formula = useMemo(() => parseFormula(example.formula), [example])
  if (!calc.ok) return null

  return (
    <div className="window">
      <div className="window-bar">
        <span className="window-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className="window-title">Error Bars, live in this page</span>
      </div>
      <div className="window-body">
        <div className="demo-head">
          <div className="tabs" role="group" aria-label="Which pendulum">
            {IDS.map((id, i) => (
              <button
                key={id}
                type="button"
                className="chip"
                aria-pressed={i === index}
                onClick={() => {
                  setIndex(i)
                  setPlaying(false)
                }}
              >
                {LABELS[id]}
              </button>
            ))}
          </div>
          <button type="button" className="pill" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}>
            {playing ? 'Pause the walkthrough' : 'Play the walkthrough'}
          </button>
        </div>
        <div className="demo-grid">
          <div className="demo-left">
            <p className="demo-formula">
              <VarName name="g" /> <span className="m-bin">=</span> <MathView node={formula.expr} label="g equals 4 pi squared L over T squared" />
            </p>
            <ul className="demo-inputs">
              {calc.measurements.map((m) => (
                <li key={m.name}>
                  <VarName name={m.name} /> = {m.value} ± {m.sigma} {example.inputs.find((i) => i.name === m.name)?.unit}
                </li>
              ))}
            </ul>
            <ExampleBadge example={example} />
          </div>
          <div className="demo-right">
            <Answers calc={calc} state={state} raw={false} compact />
          </div>
        </div>
        <Histogram mc={calc.mc} linear={calc.linear.ok ? { value: calc.linear.value, sigma: calc.linear.sigma } : undefined} disagree={calc.verdict.kind === 'disagree'} />
      </div>
    </div>
  )
}
