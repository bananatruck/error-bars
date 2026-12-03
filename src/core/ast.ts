// The expression tree shared by the parser, the differentiator, the evaluator and the typesetter.

export type Node =
  | { kind: 'num'; value: number }
  | { kind: 'const'; name: 'pi' }
  | { kind: 'var'; name: string }
  | { kind: 'neg'; arg: Node }
  | { kind: 'add'; left: Node; right: Node }
  | { kind: 'sub'; left: Node; right: Node }
  | { kind: 'mul'; left: Node; right: Node }
  | { kind: 'div'; left: Node; right: Node }
  | { kind: 'pow'; base: Node; exp: Node }
  | { kind: 'call'; fn: FnName; arg: Node }

export const FUNCTIONS = [
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'exp',
  'ln',
  'log10',
  'sqrt',
  'abs',
] as const

export type FnName = (typeof FUNCTIONS)[number]

export function isFunctionName(name: string): name is FnName {
  return (FUNCTIONS as readonly string[]).includes(name)
}

export const num = (value: number): Node => ({ kind: 'num', value })
export const v = (name: string): Node => ({ kind: 'var', name })
export const PI: Node = { kind: 'const', name: 'pi' }
export const neg = (arg: Node): Node => ({ kind: 'neg', arg })
export const add = (left: Node, right: Node): Node => ({ kind: 'add', left, right })
export const sub = (left: Node, right: Node): Node => ({ kind: 'sub', left, right })
export const mul = (left: Node, right: Node): Node => ({ kind: 'mul', left, right })
export const div = (left: Node, right: Node): Node => ({ kind: 'div', left, right })
export const pow = (base: Node, exp: Node): Node => ({ kind: 'pow', base, exp })
export const call = (fn: FnName, arg: Node): Node => ({ kind: 'call', fn, arg })

/** The variable names in an expression, in order of first appearance. */
export function variables(node: Node): string[] {
  const seen: string[] = []
  const walk = (n: Node): void => {
    switch (n.kind) {
      case 'num':
      case 'const':
        return
      case 'var':
        if (!seen.includes(n.name)) seen.push(n.name)
        return
      case 'neg':
      case 'call':
        walk(n.arg)
        return
      case 'pow':
        walk(n.base)
        walk(n.exp)
        return
      default:
        walk(n.left)
        walk(n.right)
    }
  }
  walk(node)
  return seen
}

export function dependsOn(node: Node, name: string): boolean {
  return variables(node).includes(name)
}
