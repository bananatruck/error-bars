// The disagreement rule. The derivative method assumes the formula is close to a straight line over
// the range of the inputs' uncertainties. When it is not, the simulated results show it in one of five
// ways. Each limit is well above the simulation's own noise at 10,000 draws or more; tests/compare.test.ts
// measures that noise over 200 seeds.

import type { Linear } from './propagate.ts'
import { type Simulation, describe } from './montecarlo.ts'

export const RULE = {
  /** The simulated standard deviation differs from the derivative estimate by more than this fraction. */
  width: 0.1,
  /** The simulated mean sits further than this many derivative uncertainties from the formula's value. */
  shift: 0.25,
  /** The absolute sample skewness is larger than this. */
  skew: 0.5,
  /** The spread of the first and second halves of the draws differs by more than this fraction. */
  tails: 0.1,
  /** Fewer draws than this are too noisy to judge. */
  minDraws: 10_000,
} as const

export interface Reason {
  check: 'width' | 'shift' | 'skew' | 'tails' | 'undefined' | 'no-linear'
  text: string
}

export type Verdict =
  | { kind: 'agree'; notes: string[] }
  | { kind: 'disagree'; reasons: Reason[] }
  | { kind: 'too-few'; text: string }

function pct(x: number): string {
  return `${Math.round(x * 100)}%`
}

export function compare(linear: Linear, mc: Simulation): Verdict {
  if (mc.draws < RULE.minDraws) {
    return { kind: 'too-few', text: `Run at least ${RULE.minDraws.toLocaleString('en-US')} draws before comparing; fewer are too noisy to judge.` }
  }
  const reasons: Reason[] = []
  if (!linear.ok) reasons.push({ check: 'no-linear', text: linear.reason })
  if (mc.nonFinite > 0) {
    reasons.push({
      check: 'undefined',
      text: `${mc.nonFinite.toLocaleString('en-US')} of ${mc.draws.toLocaleString('en-US')} draws gave no number (for example a division by zero or the square root of a negative), so the inputs reach a region where the formula breaks.`,
    })
  }
  if (linear.ok && mc.finite >= 2) {
    const s = linear.sigma
    if (s === 0) {
      if (mc.sd > 0) {
        reasons.push({ check: 'width', text: 'The derivative method gives no spread at all, but the simulated results do spread: every derivative is zero at the measured values, which is exactly where the linear method fails.' })
      }
    } else {
      const ratio = mc.sd / s - 1
      if (Math.abs(ratio) > RULE.width) {
        reasons.push({
          check: 'width',
          text: `The simulated spread is ${pct(Math.abs(ratio))} ${ratio > 0 ? 'wider' : 'narrower'} than the derivative estimate (the rule allows ${pct(RULE.width)}).`,
        })
      }
      const shift = (mc.mean - linear.value) / s
      if (Math.abs(shift) > RULE.shift) {
        reasons.push({
          check: 'shift',
          text: `The simulated average is ${Math.abs(shift).toFixed(2)} uncertainties ${shift > 0 ? 'above' : 'below'} the formula's value at the measured inputs (the rule allows ${RULE.shift}).`,
        })
      }
    }
    if (Math.abs(mc.skewness) > RULE.skew) {
      reasons.push({
        check: 'skew',
        text: `The simulated results are lopsided (skewness ${mc.skewness.toFixed(2)}; the rule allows ${RULE.skew} either way), so one side of a single ± is longer than the other.`,
      })
    }
  }
  if (mc.finite >= RULE.minDraws) {
    const half = Math.floor(mc.samples.length / 2)
    const a = describe(mc.samples.subarray(0, half)).sd
    const b = describe(mc.samples.subarray(half)).sd
    const change = Math.abs(a - b) / Math.min(a, b)
    if (Number.isFinite(change) && change > RULE.tails) {
      reasons.push({
        check: 'tails',
        text: `The simulated spread changes by ${pct(change)} between the first and second half of the draws, a sign of a few extreme results: here a standard deviation is not a steady summary, so quote the range that holds the central 68% of draws instead.`,
      })
    }
  }
  if (reasons.length > 0) return { kind: 'disagree', reasons }
  return { kind: 'agree', notes: [] }
}

/** The rule in plain words, shown on the page. */
export const RULE_TEXT = [
  `The two answers are said to disagree when any of these holds:`,
  `the simulated spread differs from the derivative estimate by more than ${pct(RULE.width)};`,
  `the simulated average moves more than ${RULE.shift} of an uncertainty away from the formula's value;`,
  `the simulated results are lopsided, with skewness beyond ±${RULE.skew};`,
  `the spread of the first half of the draws differs from the second half by more than ${pct(RULE.tails)}, a sign of a few extreme results;`,
  `or some draws give no number at all.`,
  `How far apart is too far: on a formula that is exactly a straight line, 200 different seeds at ${RULE.minDraws.toLocaleString('en-US')} draws never came within two and a half times of any of these limits, so a warning means the formula curves over the range of your uncertainties, not that the simulation was unlucky.`,
]
