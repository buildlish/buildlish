/**
 * ExpressionEngine v2 — sandboxed expression language for workflows.
 *
 * Used by transition guards, node `if` conditions, approver resolution,
 * conditional field requirements, and AI policy conditions.
 *
 * Surface examples:
 *   record.amount > 10000 && user.role == "manager"
 *   contains(["draft","submitted"], record.state)
 *   days_since(record.created_at) > 7
 *   record.items.filter(it => it.status == "pending").length > 0
 *
 * Purely interpreted. No eval, no Function ctor, no I/O. Hand-written
 * Pratt parser + tree-walk interpreter. ~600 LOC.
 */

export interface ExprContext {
  record?: any
  old_record?: any
  user?: any
  tenant?: any
  now?: string | Date
  nodes?: Record<string, any>
  trigger?: any
  env?: Record<string, string | undefined>
}

// ─────────────────────────────────────────────────────────────────────
// Lexer
// ─────────────────────────────────────────────────────────────────────

type TokenType =
  | 'number' | 'string' | 'ident' | 'punc' | 'op' | 'keyword' | 'eof'

interface Token { type: TokenType; value: any; pos: number }

const KEYWORDS = new Set(['true', 'false', 'null', 'in'])

function tokenize(src: string): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]!

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i++; continue }

    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      let val = ''
      while (j < src.length && src[j] !== quote) {
        if (src[j] === '\\' && j + 1 < src.length) {
          const n = src[j + 1]!
          val += n === 'n' ? '\n' : n === 't' ? '\t' : n
          j += 2
        } else { val += src[j]!; j++ }
      }
      if (j >= src.length) throw new ExpressionError(`Unterminated string at ${i}`)
      out.push({ type: 'string', value: val, pos: i })
      i = j + 1
      continue
    }

    if (ch >= '0' && ch <= '9') {
      let j = i
      while (j < src.length && (isDigit(src[j]!) || src[j] === '.')) j++
      out.push({ type: 'number', value: Number(src.slice(i, j)), pos: i })
      i = j
      continue
    }

    if (isIdentStart(ch)) {
      let j = i
      while (j < src.length && isIdentCont(src[j]!)) j++
      const word = src.slice(i, j)
      if (KEYWORDS.has(word)) out.push({ type: 'keyword', value: word, pos: i })
      else out.push({ type: 'ident', value: word, pos: i })
      i = j
      continue
    }

    const two = src.slice(i, i + 2)
    if (['==', '!=', '<=', '>=', '&&', '||', '=>'].includes(two)) {
      out.push({ type: 'op', value: two, pos: i }); i += 2; continue
    }

    if ('+-*/%<>!?:.,()[]{}'.includes(ch)) {
      const ops = '+-*/%<>!'
      out.push({ type: ops.includes(ch) ? 'op' : 'punc', value: ch, pos: i })
      i++
      continue
    }

    throw new ExpressionError(`Unexpected character '${ch}' at ${i}`)
  }
  out.push({ type: 'eof', value: null, pos: src.length })
  return out
}

function isDigit(c: string): boolean { return c >= '0' && c <= '9' }
function isIdentStart(c: string): boolean { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c === '$' }
function isIdentCont(c: string): boolean { return isIdentStart(c) || isDigit(c) }

// ─────────────────────────────────────────────────────────────────────
// AST
// ─────────────────────────────────────────────────────────────────────

type Node =
  | { kind: 'lit'; value: any }
  | { kind: 'ident'; name: string }
  | { kind: 'member'; obj: Node; prop: string }
  | { kind: 'index'; obj: Node; idx: Node }
  | { kind: 'call'; callee: Node; args: Node[] }
  | { kind: 'unary'; op: string; arg: Node }
  | { kind: 'binary'; op: string; left: Node; right: Node }
  | { kind: 'logical'; op: string; left: Node; right: Node }
  | { kind: 'ternary'; cond: Node; thn: Node; els: Node }
  | { kind: 'array'; items: Node[] }
  | { kind: 'object'; entries: Array<[string, Node]> }
  | { kind: 'arrow'; params: string[]; body: Node }

// ─────────────────────────────────────────────────────────────────────
// Pratt parser
// ─────────────────────────────────────────────────────────────────────

const PREC: Record<string, number> = {
  '||': 1, '&&': 2,
  '==': 3, '!=': 3,
  '<': 4, '<=': 4, '>': 4, '>=': 4, 'in': 4,
  '+': 5, '-': 5,
  '*': 6, '/': 6, '%': 6,
}

class Parser {
  private i = 0
  constructor(private toks: Token[]) {}

  peek(o = 0): Token { return this.toks[this.i + o]! }
  eat(): Token { return this.toks[this.i++]! }
  expect(type: TokenType, value?: any): Token {
    const t = this.eat()
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new ExpressionError(`Expected ${value ?? type} at ${t.pos}, got ${String(t.value)}`)
    }
    return t
  }

  parse(): Node {
    const e = this.parseExpr(0)
    if (this.peek().type !== 'eof') throw new ExpressionError(`Unexpected token at ${this.peek().pos}`)
    return e
  }

  parseExpr(minPrec: number): Node {
    let left = this.parseUnary()

    while (true) {
      const t = this.peek()
      if (t.type === 'punc' && t.value === '?') {
        if (minPrec > 0) break
        this.eat()
        const thn = this.parseExpr(0)
        this.expect('punc', ':')
        const els = this.parseExpr(0)
        left = { kind: 'ternary', cond: left, thn, els }
        continue
      }

      let opStr: string | null = null
      if (t.type === 'op' && PREC[t.value] !== undefined) opStr = t.value
      else if (t.type === 'keyword' && t.value === 'in') opStr = 'in'

      if (!opStr) break
      const prec = PREC[opStr]!
      if (prec < minPrec) break
      this.eat()
      const right = this.parseExpr(prec + 1)
      if (opStr === '&&' || opStr === '||') {
        left = { kind: 'logical', op: opStr, left, right }
      } else {
        left = { kind: 'binary', op: opStr, left, right }
      }
    }
    return left
  }

  parseUnary(): Node {
    const t = this.peek()
    if (t.type === 'op' && (t.value === '!' || t.value === '-' || t.value === '+')) {
      this.eat()
      return { kind: 'unary', op: t.value, arg: this.parseUnary() }
    }
    return this.parsePostfix()
  }

  parsePostfix(): Node {
    let node = this.parsePrimary()
    while (true) {
      const t = this.peek()
      if (t.type === 'punc' && t.value === '.') {
        this.eat()
        const id = this.expect('ident')
        node = { kind: 'member', obj: node, prop: id.value }
      } else if (t.type === 'punc' && t.value === '[') {
        this.eat()
        const idx = this.parseExpr(0)
        this.expect('punc', ']')
        node = { kind: 'index', obj: node, idx }
      } else if (t.type === 'punc' && t.value === '(') {
        this.eat()
        const args: Node[] = []
        if (!(this.peek().type === 'punc' && this.peek().value === ')')) {
          args.push(this.parseExpr(0))
          while (this.peek().type === 'punc' && this.peek().value === ',') {
            this.eat()
            args.push(this.parseExpr(0))
          }
        }
        this.expect('punc', ')')
        node = { kind: 'call', callee: node, args }
      } else break
    }
    return node
  }

  parsePrimary(): Node {
    const t = this.peek()

    if (t.type === 'number') { this.eat(); return { kind: 'lit', value: t.value } }
    if (t.type === 'string') { this.eat(); return { kind: 'lit', value: t.value } }
    if (t.type === 'keyword') {
      this.eat()
      if (t.value === 'true') return { kind: 'lit', value: true }
      if (t.value === 'false') return { kind: 'lit', value: false }
      if (t.value === 'null') return { kind: 'lit', value: null }
    }
    if (t.type === 'ident') {
      // arrow: ident => expr OR (a, b) => expr (handled in punc '(' below)
      if (this.peek(1).type === 'op' && this.peek(1).value === '=>') {
        this.eat()
        this.eat()
        const body = this.parseExpr(0)
        return { kind: 'arrow', params: [t.value], body }
      }
      this.eat()
      return { kind: 'ident', name: t.value }
    }
    if (t.type === 'punc' && t.value === '(') {
      // could be parenthesised expr OR arrow with multiple params
      this.eat()
      // Try arrow detection: collect idents until )
      const save = this.i
      const params: string[] = []
      let isArrow = true
      if (this.peek().type === 'punc' && this.peek().value === ')') {
        // ()=>body
      } else {
        while (true) {
          const p = this.peek()
          if (p.type !== 'ident') { isArrow = false; break }
          params.push(p.value)
          this.eat()
          if (this.peek().type === 'punc' && this.peek().value === ',') { this.eat(); continue }
          break
        }
      }
      if (isArrow && this.peek().type === 'punc' && this.peek().value === ')' && this.peek(1)?.type === 'op' && this.peek(1)?.value === '=>') {
        this.eat() // )
        this.eat() // =>
        const body = this.parseExpr(0)
        return { kind: 'arrow', params, body }
      }
      // Backtrack: it's just a parenthesised expression
      this.i = save
      const e = this.parseExpr(0)
      this.expect('punc', ')')
      return e
    }
    if (t.type === 'punc' && t.value === '[') {
      this.eat()
      const items: Node[] = []
      if (!(this.peek().type === 'punc' && this.peek().value === ']')) {
        items.push(this.parseExpr(0))
        while (this.peek().type === 'punc' && this.peek().value === ',') {
          this.eat()
          items.push(this.parseExpr(0))
        }
      }
      this.expect('punc', ']')
      return { kind: 'array', items }
    }
    if (t.type === 'punc' && t.value === '{') {
      this.eat()
      const entries: Array<[string, Node]> = []
      if (!(this.peek().type === 'punc' && this.peek().value === '}')) {
        do {
          const k = this.eat()
          let key: string
          if (k.type === 'string' || k.type === 'ident') key = String(k.value)
          else throw new ExpressionError(`Expected object key at ${k.pos}`)
          this.expect('punc', ':')
          entries.push([key, this.parseExpr(0)])
        } while (this.peek().type === 'punc' && this.peek().value === ',' && (this.eat(), true))
      }
      this.expect('punc', '}')
      return { kind: 'object', entries }
    }
    throw new ExpressionError(`Unexpected token ${String(t.value)} at ${t.pos}`)
  }
}

// ─────────────────────────────────────────────────────────────────────
// Stdlib
// ─────────────────────────────────────────────────────────────────────

const STDLIB: Record<string, (...args: any[]) => any> = {
  // string
  lower: (s) => String(s ?? '').toLowerCase(),
  upper: (s) => String(s ?? '').toUpperCase(),
  trim: (s) => String(s ?? '').trim(),
  contains: (haystack, needle) => {
    if (Array.isArray(haystack)) return haystack.includes(needle)
    return String(haystack ?? '').includes(String(needle ?? ''))
  },
  starts_with: (s, p) => String(s ?? '').startsWith(String(p ?? '')),
  ends_with: (s, p) => String(s ?? '').endsWith(String(p ?? '')),
  match: (s, re) => new RegExp(re).test(String(s ?? '')),
  regex: (s, re) => new RegExp(re).test(String(s ?? '')),
  replace: (s, from, to) => String(s ?? '').replace(new RegExp(from, 'g'), String(to ?? '')),
  // collection
  len: (v) => v == null ? 0 : v.length ?? Object.keys(v).length,
  sum: (arr) => Array.isArray(arr) ? arr.reduce((a, b) => a + Number(b || 0), 0) : 0,
  avg: (arr) => Array.isArray(arr) && arr.length > 0 ? arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length : 0,
  min: (...a) => Math.min(...flat(a).map(Number)),
  max: (...a) => Math.max(...flat(a).map(Number)),
  first: (arr) => Array.isArray(arr) ? arr[0] : undefined,
  last: (arr) => Array.isArray(arr) ? arr[arr.length - 1] : undefined,
  // bool / coalesce
  coalesce: (...a) => a.find(v => v !== null && v !== undefined),
  empty: (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0),
  // time
  now: () => new Date().toISOString(),
  today: () => new Date().toISOString().split('T')[0],
  date: (s) => new Date(s).toISOString(),
  days_since: (s) => Math.floor((Date.now() - new Date(s).getTime()) / 86400000),
  hours_between: (a, b) => Math.floor((new Date(b).getTime() - new Date(a).getTime()) / 3600000),
  minutes_between: (a, b) => Math.floor((new Date(b).getTime() - new Date(a).getTime()) / 60000),
  // numeric
  abs: (n) => Math.abs(Number(n)),
  round: (n, d = 0) => { const m = Math.pow(10, Number(d)); return Math.round(Number(n) * m) / m },
  ceil: (n) => Math.ceil(Number(n)),
  floor: (n) => Math.floor(Number(n)),
  // json
  json: (v) => { try { return JSON.stringify(v) } catch { return null } },
  parse_json: (s) => { try { return JSON.parse(String(s)) } catch { return null } },
  // formatting
  format_currency: (n, cur = 'USD') => {
    try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(Number(n)) }
    catch { return String(n) }
  },
  format_date: (s, _fmt?: string) => {
    try { return new Date(s).toISOString() } catch { return String(s) }
  },
  // identity helpers (auth)
  in_group: (user, group) => Array.isArray(user?.groups) && user.groups.includes(group),
  has_permission: (user, perm) => Array.isArray(user?.permissions) && user.permissions.includes(perm),
  has_role: (user, role) => Array.isArray(user?.roles) && user.roles.includes(role),
}

function flat<T>(a: T[][]): T[] {
  const out: T[] = []
  for (const x of a) Array.isArray(x) ? out.push(...x) : out.push(x as any)
  return out
}

// ─────────────────────────────────────────────────────────────────────
// Interpreter
// ─────────────────────────────────────────────────────────────────────

export class ExpressionError extends Error {
  constructor(msg: string) { super(`[expr] ${msg}`) }
}

const ARRAY_METHODS = new Set(['filter', 'map', 'find', 'some', 'every', 'reduce', 'includes', 'join', 'slice', 'length'])

function evalNode(node: Node, ctx: ExprContext, scope: Record<string, any> = {}): any {
  switch (node.kind) {
    case 'lit': return node.value
    case 'ident': {
      const n = node.name
      if (n in scope) return scope[n]
      if (n in STDLIB) return (...a: any[]) => (STDLIB[n] as any)(...a)
      if (n === 'record') return ctx.record
      if (n === 'old_record') return ctx.old_record
      if (n === 'user') return ctx.user
      if (n === 'tenant') return ctx.tenant
      if (n === 'now') return ctx.now ?? new Date().toISOString()
      if (n === 'nodes') return ctx.nodes
      if (n === 'trigger') return ctx.trigger
      if (n === 'env') return ctx.env || {}
      return undefined
    }
    case 'member': {
      const obj = evalNode(node.obj, ctx, scope)
      if (obj == null) return undefined
      if (Array.isArray(obj) && node.prop === 'length') return obj.length
      // method binding: arr.filter(...) etc.
      if (Array.isArray(obj) && ARRAY_METHODS.has(node.prop)) {
        return (...args: any[]) => arrayMethod(obj, node.prop, args, ctx, scope)
      }
      return obj[node.prop]
    }
    case 'index': {
      const obj = evalNode(node.obj, ctx, scope)
      const idx = evalNode(node.idx, ctx, scope)
      if (obj == null) return undefined
      return obj[idx as any]
    }
    case 'call': {
      const fn = evalNode(node.callee, ctx, scope)
      const args = node.args.map(a => a.kind === 'arrow' ? makeArrow(a, ctx, scope) : evalNode(a, ctx, scope))
      if (typeof fn !== 'function') throw new ExpressionError(`Not callable: ${stringify(node.callee)}`)
      return fn(...args)
    }
    case 'unary': {
      const v = evalNode(node.arg, ctx, scope)
      if (node.op === '!') return !v
      if (node.op === '-') return -Number(v)
      if (node.op === '+') return +Number(v)
      return v
    }
    case 'binary': {
      const l = evalNode(node.left, ctx, scope)
      const r = evalNode(node.right, ctx, scope)
      switch (node.op) {
        case '+': return typeof l === 'string' || typeof r === 'string' ? String(l ?? '') + String(r ?? '') : Number(l) + Number(r)
        case '-': return Number(l) - Number(r)
        case '*': return Number(l) * Number(r)
        case '/': return Number(l) / Number(r)
        case '%': return Number(l) % Number(r)
        case '==': return looseEq(l, r)
        case '!=': return !looseEq(l, r)
        case '<': return Number(l) < Number(r)
        case '<=': return Number(l) <= Number(r)
        case '>': return Number(l) > Number(r)
        case '>=': return Number(l) >= Number(r)
        case 'in': return Array.isArray(r) ? r.includes(l) : typeof r === 'string' ? r.includes(String(l)) : r != null && l in r
      }
      return undefined
    }
    case 'logical': {
      const l = evalNode(node.left, ctx, scope)
      if (node.op === '&&') return l ? evalNode(node.right, ctx, scope) : l
      return l ? l : evalNode(node.right, ctx, scope)
    }
    case 'ternary': {
      return evalNode(node.cond, ctx, scope) ? evalNode(node.thn, ctx, scope) : evalNode(node.els, ctx, scope)
    }
    case 'array': return node.items.map(i => evalNode(i, ctx, scope))
    case 'object': {
      const o: Record<string, any> = {}
      for (const [k, v] of node.entries) o[k] = evalNode(v, ctx, scope)
      return o
    }
    case 'arrow': return makeArrow(node, ctx, scope)
  }
}

function makeArrow(node: Extract<Node, { kind: 'arrow' }>, ctx: ExprContext, parentScope: Record<string, any>) {
  return (...args: any[]) => {
    const s = { ...parentScope }
    for (let i = 0; i < node.params.length; i++) s[node.params[i]!] = args[i]
    return evalNode(node.body, ctx, s)
  }
}

function arrayMethod(arr: any[], method: string, args: any[], _ctx: ExprContext, _scope: Record<string, any>): any {
  switch (method) {
    case 'length': return arr.length
    case 'includes': return arr.includes(args[0])
    case 'join': return arr.join(args[0] ?? ',')
    case 'slice': return arr.slice(args[0], args[1])
    case 'filter': return arr.filter(typeof args[0] === 'function' ? args[0] : () => true)
    case 'map': return arr.map(typeof args[0] === 'function' ? args[0] : (x) => x)
    case 'find': return arr.find(typeof args[0] === 'function' ? args[0] : () => false)
    case 'some': return arr.some(typeof args[0] === 'function' ? args[0] : () => false)
    case 'every': return arr.every(typeof args[0] === 'function' ? args[0] : () => true)
    case 'reduce': return arr.reduce(typeof args[0] === 'function' ? args[0] : (a) => a, args[1])
  }
  return undefined
}

function looseEq(a: any, b: any): boolean {
  if (a === b) return true
  if (a == null || b == null) return a == b
  if (typeof a === 'number' || typeof b === 'number') return Number(a) === Number(b)
  return String(a) === String(b)
}

function stringify(n: Node): string {
  if (n.kind === 'ident') return n.name
  if (n.kind === 'member') return `${stringify(n.obj)}.${n.prop}`
  return n.kind
}

// ─────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────

const cache = new Map<string, Node>()

export function compile(source: string): Node {
  if (cache.has(source)) return cache.get(source)!
  const tree = new Parser(tokenize(source)).parse()
  if (cache.size > 500) cache.clear()
  cache.set(source, tree)
  return tree
}

export function evaluate(source: string, ctx: ExprContext): any {
  try {
    const tree = compile(source)
    return evalNode(tree, ctx)
  } catch (err: any) {
    if (err instanceof ExpressionError) throw err
    throw new ExpressionError(`evaluation error: ${err?.message || String(err)}`)
  }
}

export function evaluateBool(source: string, ctx: ExprContext): boolean {
  return Boolean(evaluate(source, ctx))
}

/**
 * Resolve a value that may be a literal, a boolean, or `{ expression: "..." }`.
 * Used by FieldDefinition.required / readonly / invisible.
 */
export function resolveModifier(
  modifier: boolean | string | { expression: string } | undefined,
  ctx: ExprContext,
): boolean {
  if (modifier === undefined || modifier === null) return false
  if (typeof modifier === 'boolean') return modifier
  if (typeof modifier === 'string') return evaluateBool(modifier, ctx)
  if (typeof modifier === 'object' && 'expression' in modifier) {
    return evaluateBool(modifier.expression, ctx)
  }
  return false
}
