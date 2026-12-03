// Reporting a result: round the uncertainty to one or two significant figures, then round the value
// to the same decimal place (the rule in the Rochester, UBC Okanagan and Bucknell lab notes cited in the README).
//   auto: two significant figures when the uncertainty starts with the digit 1, otherwise one
//         (0.067695 -> 0.07, 0.15 -> 0.15, 19.8 -> 20 with two figures)
//   1 or 2: always that many.

export type Figures = 'auto' | 1 | 2

export interface Rounded {
  /** The value rounded to the uncertainty's last decimal place, as text. */
  value: string
  /** The uncertainty to one or two significant figures, as text. */
  sigma: string
  /** When set, both numbers are written as multiples of 10^exponent. */
  exponent: number | undefined
  /** The decimal place of the last digit kept: -2 means hundredths. */
  place: number
}

function leadingDigit(x: number): number {
  const e = Math.floor(Math.log10(x))
  // Guard against log10 landing just below an integer for exact powers of ten.
  let d = Math.floor(x / 10 ** e)
  if (d >= 10) d = 1
  if (d < 1) d = 9
  return d
}

/** x rounded to `place` (10^place), as text without floating-point noise. */
function fixed(x: number, place: number): string {
  if (place >= 0) {
    const r = Math.round(x / 10 ** place) * 10 ** place
    return (Object.is(r, -0) ? 0 : r).toFixed(0)
  }
  const s = x.toFixed(-place)
  return /^-0\.?0*$/.test(s) ? s.slice(1) : s
}

export function roundResult(value: number, sigma: number, figures: Figures = 'auto'): Rounded {
  if (!Number.isFinite(value) || !Number.isFinite(sigma) || sigma < 0) throw new Error('roundResult needs finite numbers and sigma >= 0')
  if (sigma === 0) {
    return { value: String(Number(value.toPrecision(6))), sigma: '0', exponent: undefined, place: Number.NaN }
  }
  const digits = figures === 'auto' ? (leadingDigit(sigma) === 1 ? 2 : 1) : figures
  const roundedSigma = Number(sigma.toPrecision(digits))
  // After rounding (0.096 -> 0.1) the exponent may have grown by one.
  const e = Math.floor(Math.log10(roundedSigma) + 1e-12)
  const place = e - (digits - 1)
  // Large or tiny numbers, or a last kept digit in the thousands or beyond, are written in scientific notation.
  const big = Math.max(Math.abs(value), roundedSigma)
  const exponent = place >= 3 || big >= 1e5 || big < 1e-3 ? Math.floor(Math.log10(big) + 1e-12) : undefined
  if (exponent === undefined) {
    return { value: fixed(value, place), sigma: fixed(roundedSigma, place), exponent, place }
  }
  const scale = 10 ** exponent
  const p = place - exponent
  return { value: fixed(value / scale, p), sigma: fixed(roundedSigma / scale, p), exponent, place }
}

/** Plain text such as "9.77 ± 0.22" or "(6.4 ± 0.3) × 10^-34". */
export function roundedText(r: Rounded, unit = ''): string {
  const u = unit ? ` ${unit}` : ''
  if (r.exponent === undefined) return `${r.value} ± ${r.sigma}${u}`
  return `(${r.value} ± ${r.sigma}) × 10^${r.exponent}${u}`
}

/** The unrounded numbers, to seven significant figures. */
export function unrounded(x: number): string {
  if (x === 0) return '0'
  return String(Number(x.toPrecision(7)))
}
