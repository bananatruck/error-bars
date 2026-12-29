// The live product in the hero: the sample pendulum, with a slider for how well its period was timed. Drag it and the
// same calculation the calculator runs shows the two answers part ways.

import { useDeferredValue, useId, useMemo, useState, type ReactNode } from 'react'
import { calculate } from '../core/calculate.ts'
import { EXAMPLES } from '../samples/examples.ts'
import { Answers } from './Answers.tsx'
import { ErrorBarPlot } from './ErrorBarPlot.tsx'
import { ExampleBadge, stateFor } from './Workbench.tsx'

const example = EXAMPLES.find((e) => e.id === 'pendulum-1')!
const START = Number(example.inputs.find((i) => i.name === 'T')!.sigma)

export function HeroDemo(): ReactNode {
  const id = useId()
  const [sigma, setSigma] = useState(START)
  // The slider answers at once; the 100,000 draws follow when the browser has time.
  const settled = useDeferredValue(sigma)
  const state = useMemo(() => {
    const s = stateFor(example)
    return { ...s, inputs: s.inputs.map((i) => (i.name === 'T' ? { ...i, sigma: String(settled) } : i)) }
  }, [settled])
  const calc = useMemo(() => calculate(state), [state])
  if (!calc.ok) return null
  return (
    <div className="demo">
      <div className="demo-ask">
        <label htmlFor={id}>
          How well did you time the swing? <output>T = 1.97 ± {sigma.toFixed(2)} s</output>
        </label>
        <input id={id} type="range" min={0.01} max={0.4} step={0.01} value={sigma} onChange={(e) => setSigma(Number(e.target.value))} aria-valuetext={`plus or minus ${sigma.toFixed(2)} seconds`} />
        <p className="demo-ends">
          <span>many swings, divided</span>
          <span>one swing, by hand</span>
        </p>
      </div>
      <ErrorBarPlot calc={calc} min={0} max={24} step={4} unit="m/s²" />
      <Answers calc={calc} state={state} raw={false} compact />
      <ExampleBadge example={example} />
    </div>
  )
}
