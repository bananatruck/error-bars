// Both answers as points with error bars on one axis: the derivative answer with its symmetric ± and the simulated
// average with the range that holds the central 68% of draws.

import type { ReactNode } from 'react'
import type { Calculation } from '../core/calculate.ts'
import { unrounded } from '../core/rounding.ts'

type Done = Extract<Calculation, { ok: true }>

const W = 600
const H = 206
const LEFT = 18
const RIGHT = 18
const AXIS = 150

/** The axis is fixed by the caller, so the bars can be seen to grow as an uncertainty does. */
export function ErrorBarPlot({ calc, min, max, step, unit }: { calc: Done; min: number; max: number; step: number; unit: string }): ReactNode {
  const x = (v: number): number => LEFT + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (W - LEFT - RIGHT)
  const ticks: number[] = []
  for (let v = min; v <= max + step / 2; v += step) ticks.push(v)
  const { linear, mc } = calc
  if (!linear.ok) return null
  const rows = [
    { key: 'derivative', label: 'By derivatives', y: 48, at: linear.value, lo: linear.value - linear.sigma, hi: linear.value + linear.sigma },
    { key: 'simulation', label: 'By simulation', y: 114, at: mc.mean, lo: mc.low, hi: mc.high },
  ]
  const say = (r: (typeof rows)[number]): string => `${r.label}: ${unrounded(Number(r.at.toPrecision(3)))}, from ${unrounded(Number(r.lo.toPrecision(3)))} to ${unrounded(Number(r.hi.toPrecision(3)))}`
  return (
    <svg className="bars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Error bars for ${calc.name} in ${unit}. ${rows.map(say).join('. ')}.`}>
      {ticks.map((v) => (
        <g key={v}>
          <line className="bars-grid" x1={x(v)} x2={x(v)} y1={8} y2={AXIS} />
          <text className="bars-tick" x={x(v)} y={AXIS + 20}>
            {v}
          </text>
        </g>
      ))}
      <line className="bars-axis" x1={LEFT} x2={W - RIGHT} y1={AXIS} y2={AXIS} />
      <text className="bars-unit" x={W - RIGHT} y={AXIS + 44}>
        {calc.name} in {unit}
      </text>
      {rows.map((r) => (
        <g key={r.key} className={`bar-${r.key}`}>
          <text className="bars-label" x={LEFT + 6} y={r.y - 17}>
            {r.label}
          </text>
          <path className="bars-whisker" d={`M${x(r.lo)} ${r.y}H${x(r.hi)}M${x(r.lo)} ${r.y - 10}v20M${x(r.hi)} ${r.y - 10}v20`} />
          <circle className="bars-point" cx={x(r.at)} cy={r.y} r={6.5} />
        </g>
      ))}
    </svg>
  )
}
