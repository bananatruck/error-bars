// The calculator: examples, formula, measurements, settings, the two answers, the histogram and the working.

import { useId, useMemo, useState, type ReactNode } from 'react'
import { calculate, namesIn, reportText, rowsFor, type CalcState, type InputRow } from '../core/calculate.ts'
import { parseFormula, type Formula } from '../core/parse.ts'
import type { Figures } from '../core/rounding.ts'
import { RULE_TEXT } from '../core/compare.ts'
import { EXAMPLES, type Example } from '../samples/examples.ts'
import { Answers } from './Answers.tsx'
import { Histogram } from './Histogram.tsx'
import { Working } from './Working.tsx'
import { MathView, VarName } from './MathView.tsx'
import { toText } from '../core/symbolic.ts'

export const DEFAULT_SEED = 20261218
export const DEFAULT_DRAWS = 100_000

export function stateFor(e: Example, base?: Pick<CalcState, 'draws' | 'seed' | 'figures'>): CalcState {
  return {
    formula: e.formula,
    unit: e.unit,
    inputs: e.inputs.map((i) => ({ ...i })),
    draws: base?.draws ?? DEFAULT_DRAWS,
    seed: base?.seed ?? DEFAULT_SEED,
    figures: base?.figures ?? 'auto',
  }
}

export function ExampleBadge({ example }: { example: Example | undefined }): ReactNode {
  if (!example) return <span className="badge badge-own">Your own numbers</span>
  if (example.kind === 'sample') return <span className="badge badge-sample">Sample data, made up for this app</span>
  return <span className="badge badge-worked">Worked example from a lab handout</span>
}

export function Workbench({ initial = 'pendulum-1' }: { initial?: string }): ReactNode {
  const id = useId()
  const [exampleId, setExampleId] = useState<string | undefined>(initial)
  const [state, setState] = useState<CalcState>(() => stateFor(EXAMPLES.find((e) => e.id === initial)!))
  const [raw, setRaw] = useState(false)
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle')
  const example = EXAMPLES.find((e) => e.id === exampleId)
  const calc = useMemo(() => calculate(state), [state])

  const edit = (patch: Partial<CalcState>): void => {
    setState((s) => ({ ...s, ...patch }))
    setExampleId(undefined)
    setCopied('idle')
  }
  // Rounding, draws and seed change how the answer is computed and shown, not the numbers,
  // so a loaded example stays loaded, with its source and published answer.
  const setting = (patch: Partial<Pick<CalcState, 'figures' | 'draws' | 'seed'>>): void => {
    setState((s) => ({ ...s, ...patch }))
    setCopied('idle')
  }
  const setFormula = (formula: string): void => {
    const names = namesIn(formula)
    setState((s) => ({ ...s, formula, inputs: names ? rowsFor(names, s.inputs) : s.inputs }))
    setExampleId(undefined)
    setCopied('idle')
  }
  const setRow = (name: string, patch: Partial<InputRow>): void => edit({ inputs: state.inputs.map((r) => (r.name === name ? { ...r, ...patch } : r)) })
  const load = (e: Example): void => {
    setState((s) => stateFor(e, s))
    setExampleId(e.id)
    setCopied('idle')
  }
  const copy = async (): Promise<void> => {
    if (!calc.ok) return
    try {
      await navigator.clipboard.writeText(reportText(calc, state))
      setCopied('done')
    } catch {
      setCopied('failed')
    }
  }

  const parsed = useMemo(() => tryParse(state.formula), [state.formula])
  const typeset: ReactNode = parsed ? (
    <span className="formula-typeset">
      {parsed.name ? (
        <>
          <VarName name={parsed.name} /> <span className="m-bin">=</span>{' '}
        </>
      ) : null}
      <MathView node={parsed.expr} label={toText(parsed.expr)} />
    </span>
  ) : null

  const groups: [string, Example[]][] = [
    ['Sample lab data', EXAMPLES.filter((e) => e.kind === 'sample')],
    ['Worked examples from lab handouts', EXAMPLES.filter((e) => e.kind === 'worked')],
  ]

  return (
    <div className="workbench">
      <div className="examples" role="group" aria-label="Examples">
        {groups.map(([label, list]) => (
          <div className="example-group" key={label}>
            <p className="example-label">{label}</p>
            <div className="chips">
              {list.map((e) => (
                <button key={e.id} type="button" className="chip" aria-pressed={exampleId === e.id} onClick={() => load(e)}>
                  {e.title}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="example-note">
        <ExampleBadge example={example} />
        {example ? <p>{example.note}</p> : <p>You changed the numbers, so this is your own calculation.</p>}
        {example?.source ? (
          <p className="source">
            Source: <a href={example.source.url}>{example.source.name}</a>. Its published answer: <strong>{example.published}</strong>.
          </p>
        ) : null}
      </div>

      <div className="bench-grid">
        <section className="bench-inputs" aria-label="Formula and measurements">
          <label className="field" htmlFor={`${id}-formula`}>
            <span className="field-label">Formula</span>
            <input
              id={`${id}-formula`}
              className="input input-formula"
              value={state.formula}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={!calc.ok && calc.stage === 'formula'}
              aria-describedby={`${id}-formula-help`}
              onChange={(e) => setFormula(e.target.value)}
            />
          </label>
          <p className="field-help" id={`${id}-formula-help`}>
            {!calc.ok && calc.stage === 'formula' ? (
              <span className="error">
                {calc.message} (at character {calc.position + 1})
              </span>
            ) : (
              <>Write it as you would on paper: 4 pi^2 L / T^2. Functions: sin, cos, tan, asin, acos, atan, exp, ln, log10, sqrt, abs. Angles in radians.</>
            )}
          </p>
          {typeset ? <p className="formula-preview">{typeset}</p> : null}

          <table className="measurements">
            <caption>Measurements</caption>
            <thead>
              <tr>
                <th scope="col">Quantity</th>
                <th scope="col">Value</th>
                <th scope="col">Uncertainty ±</th>
                <th scope="col">Unit (a label)</th>
              </tr>
            </thead>
            <tbody>
              {state.inputs.map((r) => {
                const bad = !calc.ok && calc.stage === 'inputs' && calc.names.includes(r.name)
                return (
                  <tr key={r.name}>
                    <th scope="row">
                      <VarName name={r.name} />
                    </th>
                    <td>
                      <input className="input input-num" inputMode="decimal" aria-label={`Value of ${r.name}`} aria-invalid={bad} value={r.value} onChange={(e) => setRow(r.name, { value: e.target.value })} />
                    </td>
                    <td>
                      <input className="input input-num" inputMode="decimal" aria-label={`Uncertainty of ${r.name}`} aria-invalid={bad} value={r.sigma} onChange={(e) => setRow(r.name, { sigma: e.target.value })} />
                    </td>
                    <td>
                      <input className="input input-unit" aria-label={`Unit of ${r.name}`} value={r.unit} onChange={(e) => setRow(r.name, { unit: e.target.value })} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!calc.ok && calc.stage === 'inputs' ? <p className="error">{calc.message}</p> : null}

          <div className="settings">
            <label className="field">
              <span className="field-label">Unit of the result (a label)</span>
              <input className="input" value={state.unit} onChange={(e) => edit({ unit: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">Significant figures</span>
              <select className="input" value={String(state.figures)} onChange={(e) => setting({ figures: (e.target.value === 'auto' ? 'auto' : Number(e.target.value)) as Figures })}>
                <option value="auto">2 if it starts with 1, else 1</option>
                <option value="1">Always 1</option>
                <option value="2">Always 2</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Draws</span>
              <select className="input" value={state.draws} onChange={(e) => setting({ draws: Number(e.target.value) })}>
                <option value={10_000}>10,000</option>
                <option value={100_000}>100,000</option>
                <option value={1_000_000}>1,000,000</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Seed</span>
              <input
                className="input input-num"
                inputMode="numeric"
                value={state.seed}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, '').slice(0, 10))
                  setting({ seed: Number.isFinite(n) ? n >>> 0 : DEFAULT_SEED })
                }}
              />
            </label>
          </div>
          <div className="bench-actions">
            <label className="check">
              <input type="checkbox" checked={raw} onChange={(e) => setRaw(e.target.checked)} /> Show unrounded numbers
            </label>
            <button type="button" className="button button-quiet" disabled={!calc.ok} onClick={() => void copy()}>
              Copy the working for my report
            </button>
            <span className="copy-status" role="status">
              {copied === 'done' ? 'Copied.' : copied === 'failed' ? 'The browser blocked copying; select the working and copy it by hand.' : ''}
            </span>
          </div>
        </section>

        <section className="bench-results" aria-label="Results">
          {calc.ok ? (
            <>
              <Answers calc={calc} state={state} raw={raw} />
              <Histogram mc={calc.mc} linear={calc.linear.ok ? { value: calc.linear.value, sigma: calc.linear.sigma } : undefined} disagree={calc.verdict.kind === 'disagree'} />
            </>
          ) : (
            <p className="empty">Fix the formula or the measurements on the left and both answers appear here.</p>
          )}
        </section>
      </div>

      {calc.ok ? (
        <section className="bench-working" aria-labelledby={`${id}-working`}>
          <h3 id={`${id}-working`}>The working</h3>
          <p className="muted">
            σ<sub><VarName name={calc.name} /></sub>² is the sum of (∂<VarName name={calc.name} />/∂x · σ<sub>x</sub>)² over the inputs, evaluated at the measured values.
          </p>
          <Working name={calc.name} linear={calc.linear} />
        </section>
      ) : null}

      <section className="assumptions" aria-label="Assumptions and the disagreement rule">
        <div>
          <h3>What this assumes</h3>
          <ul>
            <li>The inputs are independent. Correlated inputs are not supported.</li>
            <li>Each uncertainty is one standard deviation. The derivative method also assumes it is small enough that the formula is close to a straight line across it; the simulation is there to test that.</li>
            <li>The simulation draws each input from a normal (Gaussian) distribution: {state.draws.toLocaleString('en-US')} draws, seed {state.seed}. The same seed always gives the same answer.</li>
            <li>Units are labels only. Error Bars does not check or convert them.</li>
            <li>No model or server is involved: every number is computed in this page.</li>
          </ul>
        </div>
        <div>
          <h3>When the two are said to disagree</h3>
          <ul>
            {RULE_TEXT.slice(1, -1).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="muted">{RULE_TEXT[RULE_TEXT.length - 1]}</p>
        </div>
      </section>
    </div>
  )
}

function tryParse(formula: string): Formula | undefined {
  try {
    return parseFormula(formula)
  } catch {
    return undefined
  }
}
