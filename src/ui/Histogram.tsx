// The simulated results as a histogram, with the normal curve the derivative method assumes drawn over it.
// The bars fill in draw by draw once per new result (the page's one moment of motion), except under
// prefers-reduced-motion, where the finished histogram is drawn at once.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Simulation } from '../core/montecarlo.ts'
import { quantile } from '../core/montecarlo.ts'
import { unrounded } from '../core/rounding.ts'

const BINS = 48
const W = 640
const H = 200
const PAD = 8

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface Props {
  mc: Simulation
  /** The derivative method's centre and spread, when it has one. */
  linear: { value: number; sigma: number } | undefined
  disagree: boolean
  animate?: boolean
}

export function Histogram({ mc, linear, disagree, animate = true }: Props): ReactNode {
  const { lo, hi, binOf } = useMemo(() => {
    const finite = mc.samples.filter((x) => !Number.isNaN(x)).sort()
    let a = finite.length ? quantile(finite, 0.002) : 0
    let b = finite.length ? quantile(finite, 0.998) : 1
    if (linear && linear.sigma > 0) {
      a = Math.min(a, linear.value - 3.5 * linear.sigma)
      b = Math.max(b, linear.value + 3.5 * linear.sigma)
    }
    if (!(b > a)) {
      a -= 1
      b += 1
    }
    const width = (b - a) / BINS
    return {
      lo: a,
      hi: b,
      binOf: (x: number): number => (Number.isNaN(x) || x < a || x >= b ? -1 : Math.min(BINS - 1, Math.floor((x - a) / width))),
    }
  }, [mc, linear])

  const bins = useMemo(() => {
    const idx = new Int16Array(mc.samples.length)
    for (let i = 0; i < mc.samples.length; i++) idx[i] = binOf(mc.samples[i]!)
    return idx
  }, [mc, binOf])
  const full = useMemo(() => {
    const c = new Array<number>(BINS).fill(0)
    for (const k of bins) if (k >= 0) c[k]!++
    return c
  }, [bins])

  // While filling, `partial` holds the counts of the first draws; when it is undefined the full histogram shows.
  const [partial, setPartial] = useState<number[] | undefined>(undefined)
  useEffect(() => {
    if (!animate || reducedMotion()) {
      setPartial(undefined)
      return
    }
    const c = new Array<number>(BINS).fill(0)
    let done = 0
    let frame = 0
    const start = performance.now()
    const duration = 900
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / duration)
      // Ease out so the shape settles rather than stops.
      const target = Math.round(bins.length * (1 - (1 - t) ** 3))
      for (; done < target; done++) {
        const k = bins[done]!
        if (k >= 0) c[k]!++
      }
      if (t < 1) {
        setPartial([...c])
        frame = requestAnimationFrame(tick)
      } else setPartial(undefined)
    }
    setPartial([...c])
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [bins, animate])
  const counts = partial ?? full

  const peak = Math.max(1, ...full)
  const binW = (hi - lo) / BINS
  const xOf = (x: number): number => PAD + ((x - lo) / (hi - lo)) * (W - 2 * PAD)
  const yOf = (c: number): number => H - PAD - (c / peak) * (H - 2 * PAD - 10)

  let curve = ''
  if (linear && linear.sigma > 0) {
    const pts: string[] = []
    for (let i = 0; i <= 120; i++) {
      const x = lo + ((hi - lo) * i) / 120
      const density = Math.exp(-0.5 * ((x - linear.value) / linear.sigma) ** 2) / (linear.sigma * Math.sqrt(2 * Math.PI))
      pts.push(`${xOf(x).toFixed(1)},${yOf(density * mc.finite * binW).toFixed(1)}`)
    }
    curve = pts.join(' ')
  }
  const outside = mc.finite - full.reduce((a, b) => a + b, 0)

  return (
    <figure className={`histogram${disagree ? ' is-disagree' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Histogram of ${mc.draws.toLocaleString('en-US')} simulated results from ${unrounded(lo)} to ${unrounded(hi)}${curve ? ', with the normal curve the derivative method assumes' : ''}.`} preserveAspectRatio="none">
        <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} className="h-axis" />
        {counts.map((c, i) => {
          const x0 = xOf(lo + i * binW)
          const x1 = xOf(lo + (i + 1) * binW)
          const y = yOf(c)
          return <rect key={i} x={x0 + 0.5} width={Math.max(0, x1 - x0 - 1)} y={y} height={H - PAD - y} className="h-bar" />
        })}
        {curve ? <polyline points={curve} className="h-curve" fill="none" /> : null}
        {linear ? <line x1={xOf(linear.value)} x2={xOf(linear.value)} y1={PAD} y2={H - PAD} className="h-mark" /> : null}
      </svg>
      <figcaption>
        <span className="h-range">
          <span>{Number(lo.toPrecision(4))}</span>
          <span>{Number(hi.toPrecision(4))}</span>
        </span>
        <span className="h-legend">
          <span className="legend-item">
            <span className="key key-bar" aria-hidden="true" /> simulated results
          </span>
          {curve ? (
            <span className="legend-item">
              <span className="key key-curve" aria-hidden="true" /> what the derivative method assumes
            </span>
          ) : null}
        </span>
        {outside > 0 ? <span className="h-note">{outside.toLocaleString('en-US')} results fall outside the plotted range.</span> : null}
      </figcaption>
    </figure>
  )
}
