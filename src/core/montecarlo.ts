// The Monte Carlo check: draw every input from a normal distribution centred on its measured value
// with its uncertainty as the standard deviation, push each draw through the formula, and describe
// the spread of the results. Seeded and reproducible: the same seed, inputs and sample count always
// give the same numbers.

import type { Node } from './ast.ts'
import { variables } from './ast.ts'
import { compile } from './evaluate.ts'
import { type Measurement, checkInputs } from './propagate.ts'

/** xoshiro128** (Blackman and Vigna), seeded through splitmix32. Returns uniform integers in [0, 2^32). */
export function createRng(seed: number): () => number {
  let s = seed >>> 0
  const splitmix = (): number => {
    s = (s + 0x9e3779b9) >>> 0
    let z = s
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0
    return (z ^ (z >>> 16)) >>> 0
  }
  let a = splitmix()
  let b = splitmix()
  let c = splitmix()
  let d = splitmix()
  if ((a | b | c | d) === 0) a = 1
  return () => {
    const result = Math.imul(rotl(Math.imul(b, 5), 7), 9) >>> 0
    const t = b << 9
    c ^= a
    d ^= b
    b ^= c
    a ^= d
    c ^= t
    d = rotl(d, 11)
    return result
  }
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0
}

/** Standard normal draws by the Box-Muller transform, two per pair of uniforms. */
export function createNormal(seed: number): () => number {
  const next = createRng(seed)
  let spare: number | undefined
  return () => {
    if (spare !== undefined) {
      const s = spare
      spare = undefined
      return s
    }
    // (k + 0.5) / 2^32 lies strictly inside (0, 1), so the logarithm is finite.
    const u1 = (next() + 0.5) / 4294967296
    const u2 = (next() + 0.5) / 4294967296
    const r = Math.sqrt(-2 * Math.log(u1))
    spare = r * Math.sin(2 * Math.PI * u2)
    return r * Math.cos(2 * Math.PI * u2)
  }
}

export interface Simulation {
  seed: number
  draws: number
  /** Every result in draw order; NaN where a draw gave no finite number. */
  samples: Float64Array
  finite: number
  nonFinite: number
  mean: number
  sd: number
  skewness: number
  median: number
  /** The 15.87th and 84.13th percentiles: the central 68% of results, the range one standard deviation covers for a normal distribution. */
  low: number
  high: number
}

export function simulate(expr: Node, inputs: readonly Measurement[], draws: number, seed: number): Simulation {
  checkInputs(expr, inputs)
  if (!Number.isInteger(draws) || draws < 2) throw new Error('The number of draws must be a whole number of at least 2.')
  const names = variables(expr)
  const mus = names.map((n) => inputs.find((m) => m.name === n)!.value)
  const sigmas = names.map((n) => inputs.find((m) => m.name === n)!.sigma)
  const f = compile(expr, names)
  const normal = createNormal(seed)
  const xs = new Float64Array(names.length)
  const samples = new Float64Array(draws)
  for (let k = 0; k < draws; k++) {
    for (let i = 0; i < names.length; i++) {
      // A zero uncertainty still consumes a draw, so adding or removing an uncertainty does not shift the others.
      const z = normal()
      xs[i] = mus[i]! + sigmas[i]! * z
    }
    const y = f(xs)
    samples[k] = Number.isFinite(y) ? y : Number.NaN
  }
  return { seed, draws, samples, ...describe(samples) }
}

export function describe(samples: Float64Array): Omit<Simulation, 'seed' | 'draws' | 'samples'> {
  const finiteValues = samples.filter((x) => !Number.isNaN(x))
  const n = finiteValues.length
  const nonFinite = samples.length - n
  if (n < 2) {
    return { finite: n, nonFinite, mean: Number.NaN, sd: Number.NaN, skewness: Number.NaN, median: Number.NaN, low: Number.NaN, high: Number.NaN }
  }
  let mean = 0
  for (const x of finiteValues) mean += x
  mean /= n
  let m2 = 0
  let m3 = 0
  for (const x of finiteValues) {
    const dx = x - mean
    m2 += dx * dx
    m3 += dx * dx * dx
  }
  const sd = Math.sqrt(m2 / (n - 1))
  // Sample skewness g1 = m3 / m2^(3/2) with population moments; 0 for a symmetric distribution.
  const pm2 = m2 / n
  const skewness = pm2 === 0 ? 0 : m3 / n / pm2 ** 1.5
  const sorted = finiteValues.sort()
  return {
    finite: n,
    nonFinite,
    mean,
    sd,
    skewness,
    median: quantile(sorted, 0.5),
    low: quantile(sorted, 0.15865525393145707),
    high: quantile(sorted, 0.8413447460685429),
  }
}

/** Linear interpolation between order statistics (the R type 7 rule). `sorted` must be ascending. */
export function quantile(sorted: Float64Array, p: number): number {
  const h = (sorted.length - 1) * p
  const lo = Math.floor(h)
  const hi = Math.min(lo + 1, sorted.length - 1)
  return sorted[lo]! + (h - lo) * (sorted[hi]! - sorted[lo]!)
}
