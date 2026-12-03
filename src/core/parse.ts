// A small recursive-descent parser for the formulas a lab student writes.
// Grammar (lowest to highest precedence):
//   formula := [name '='] sum
//   sum     := product (('+' | '-') product)*
//   product := unary (('*' | '/') unary | unary-without-sign)*      juxtaposition is multiplication: 4 pi^2 L
//   unary   := ('-' | '+') unary | power
//   power   := atom ['^' unary]                                       right associative: a^b^c = a^(b^c)
//   atom    := number | name | function '(' sum ')' | '(' sum ')'
// So -x^2 is -(x^2), 1/2 x is (1/2) x, and T^-2 is allowed.

import { type Node, type FnName, isFunctionName, FUNCTIONS } from './ast.ts'

export class ParseError extends Error {
  readonly position: number
  constructor(message: string, position: number) {
    super(message)
    this.name = 'ParseError'
    this.position = position
  }
}

type Token =
  | { t: 'num'; value: number; pos: number; text: string }
  | { t: 'name'; name: string; pos: number }
  | { t: 'op'; op: '+' | '-' | '*' | '/' | '^' | '(' | ')' | '='; pos: number }
  | { t: 'end'; pos: number }

const SUPERSCRIPTS: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁻': '-',
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < source.length) {
    const c = source[i]!
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(i))
      if (!m) throw new ParseError(`A lone "." is not a number.`, i)
      tokens.push({ t: 'num', value: Number(m[0]), pos: i, text: m[0] })
      i += m[0].length
      continue
    }
    if (c in SUPERSCRIPTS) {
      // x² is read as x^2, x⁻¹ as x^-1.
      let j = i
      let digits = ''
      while (j < source.length && source[j]! in SUPERSCRIPTS) {
        digits += SUPERSCRIPTS[source[j]!]
        j++
      }
      if (!/^-?\d+$/.test(digits)) throw new ParseError(`Could not read the superscript "${source.slice(i, j)}".`, i)
      tokens.push({ t: 'op', op: '^', pos: i })
      if (digits.startsWith('-')) tokens.push({ t: 'op', op: '-', pos: i })
      tokens.push({ t: 'num', value: Number(digits.replace('-', '')), pos: i, text: digits.replace('-', '') })
      i = j
      continue
    }
    if (c === 'π') {
      tokens.push({ t: 'name', name: 'pi', pos: i })
      i++
      continue
    }
    if (c === '√') {
      tokens.push({ t: 'name', name: 'sqrt', pos: i })
      i++
      continue
    }
    if (/[\p{L}_]/u.test(c)) {
      const m = /^[\p{L}_][\p{L}\p{Nd}_]*/u.exec(source.slice(i))!
      tokens.push({ t: 'name', name: m[0], pos: i })
      i += m[0].length
      continue
    }
    if (c === '*' && source[i + 1] === '*') {
      tokens.push({ t: 'op', op: '^', pos: i })
      i += 2
      continue
    }
    const ops: Record<string, Token & { t: 'op' }> = {
      '+': { t: 'op', op: '+', pos: i },
      '-': { t: 'op', op: '-', pos: i },
      '−': { t: 'op', op: '-', pos: i },
      '*': { t: 'op', op: '*', pos: i },
      '×': { t: 'op', op: '*', pos: i },
      '·': { t: 'op', op: '*', pos: i },
      '⋅': { t: 'op', op: '*', pos: i },
      '/': { t: 'op', op: '/', pos: i },
      '÷': { t: 'op', op: '/', pos: i },
      '^': { t: 'op', op: '^', pos: i },
      '(': { t: 'op', op: '(', pos: i },
      ')': { t: 'op', op: ')', pos: i },
      '=': { t: 'op', op: '=', pos: i },
    }
    const op = ops[c]
    if (!op) throw new ParseError(`The character "${c}" is not part of a formula here.`, i)
    tokens.push(op)
    i++
  }
  tokens.push({ t: 'end', pos: source.length })
  return tokens
}

export interface Formula {
  /** The name on the left of "=", or undefined when the formula has none. */
  name: string | undefined
  expr: Node
}

export function parseFormula(source: string): Formula {
  const tokens = tokenize(source)
  if (tokens.length === 1) throw new ParseError('Type a formula, for example g = 4 pi^2 L / T^2.', 0)
  let name: string | undefined
  let start = 0
  const eq = tokens.findIndex((t) => t.t === 'op' && t.op === '=')
  if (eq !== -1) {
    const lhs = tokens[0]!
    if (eq !== 1 || lhs.t !== 'name') {
      throw new ParseError('Put a single name on the left of "=", for example g = ...', tokens[eq]!.pos)
    }
    if (lhs.name === 'pi' || isFunctionName(lhs.name)) {
      throw new ParseError(`"${lhs.name}" is a built-in name; choose another name for the result.`, lhs.pos)
    }
    name = lhs.name
    start = 2
  }
  const p = new Parser(tokens, start)
  const expr = p.sum()
  const rest = p.peek()
  if (rest.t !== 'end') {
    if (rest.t === 'op' && rest.op === '=') throw new ParseError('Use only one "=".', rest.pos)
    if (rest.t === 'op' && rest.op === ')') throw new ParseError('This ")" has no matching "(".', rest.pos)
    throw new ParseError('Could not read the formula from here.', rest.pos)
  }
  return { name, expr }
}

export function parseExpression(source: string): Node {
  const f = parseFormula(source)
  if (f.name !== undefined) throw new ParseError('Expected an expression without "=".', 0)
  return f.expr
}

class Parser {
  private readonly tokens: Token[]
  private i: number
  constructor(tokens: Token[], start: number) {
    this.tokens = tokens
    this.i = start
  }

  peek(): Token {
    return this.tokens[this.i]!
  }

  private next(): Token {
    return this.tokens[this.i++]!
  }

  private isOp(op: string): boolean {
    const t = this.peek()
    return t.t === 'op' && t.op === op
  }

  sum(): Node {
    let left = this.product()
    for (;;) {
      if (this.isOp('+')) {
        this.next()
        left = { kind: 'add', left, right: this.product() }
      } else if (this.isOp('-')) {
        this.next()
        left = { kind: 'sub', left, right: this.product() }
      } else return left
    }
  }

  private startsAtom(): boolean {
    const t = this.peek()
    return t.t === 'num' || t.t === 'name' || (t.t === 'op' && t.op === '(')
  }

  private product(): Node {
    let left = this.unary()
    for (;;) {
      if (this.isOp('*')) {
        this.next()
        left = { kind: 'mul', left, right: this.unary() }
      } else if (this.isOp('/')) {
        this.next()
        left = { kind: 'div', left, right: this.unary() }
      } else if (this.startsAtom()) {
        left = { kind: 'mul', left, right: this.power() }
      } else return left
    }
  }

  private unary(): Node {
    if (this.isOp('-')) {
      this.next()
      return { kind: 'neg', arg: this.unary() }
    }
    if (this.isOp('+')) {
      this.next()
      return this.unary()
    }
    return this.power()
  }

  private power(): Node {
    const base = this.atom()
    if (this.isOp('^')) {
      this.next()
      return { kind: 'pow', base, exp: this.unary() }
    }
    return base
  }

  private atom(): Node {
    const t = this.next()
    if (t.t === 'num') {
      if (!Number.isFinite(t.value)) throw new ParseError(`The number ${t.text} is too large.`, t.pos)
      if (this.peek().t === 'num') throw new ParseError('Two numbers in a row: put "*" between them.', this.peek().pos)
      return { kind: 'num', value: t.value }
    }
    if (t.t === 'name') {
      if (t.name === 'pi') return { kind: 'const', name: 'pi' }
      if (t.name === 'log') {
        throw new ParseError('"log" is ambiguous: write ln( ) for the natural log or log10( ) for base 10.', t.pos)
      }
      if (isFunctionName(t.name)) {
        if (!this.isOp('(')) throw new ParseError(`Write ${t.name}( ) with brackets, for example ${t.name}(x).`, t.pos)
        this.next()
        const arg = this.sum()
        this.expectClose(t.pos)
        return { kind: 'call', fn: t.name as FnName, arg }
      }
      return { kind: 'var', name: t.name }
    }
    if (t.t === 'op' && t.op === '(') {
      const inner = this.sum()
      this.expectClose(t.pos)
      return inner
    }
    if (t.t === 'end') throw new ParseError('The formula ends too early.', t.pos)
    throw new ParseError(`Expected a number, a name or "(" here, not "${t.op}".`, t.pos)
  }

  private expectClose(openPos: number): void {
    if (!this.isOp(')')) throw new ParseError('This "(" is never closed.', openPos)
    this.next()
  }
}

export const KNOWN_FUNCTIONS: readonly string[] = FUNCTIONS
