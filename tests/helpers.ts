import { parseFormula } from '../src/core/parse.ts'
import type { Measurement } from '../src/core/propagate.ts'
import type { Example } from '../src/samples/examples.ts'

export function fromExample(e: Example): { expr: ReturnType<typeof parseFormula>['expr']; inputs: Measurement[] } {
  return {
    expr: parseFormula(e.formula).expr,
    inputs: e.inputs.map((i) => ({ name: i.name, value: Number(i.value), sigma: Number(i.sigma) })),
  }
}
