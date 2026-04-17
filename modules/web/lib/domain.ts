/**
 * Client-side Domain Engine — model-level domain evaluation.
 *
 * A single module used by all components (Many2OneField, SmartButtons, ActionToolbar, etc.)
 * to evaluate, interpolate, and serialize domain expressions.
 *
 * Mirrors the server-side DomainEngine API (packages/core/src/domain/DomainEngine.ts)
 * without SQL compilation — client only needs JS evaluation.
 */

// ===== Types (inline, no Node.js deps) =====

export type ComparisonOperator =
  | '=' | '!=' | '>' | '<' | '>=' | '<='
  | 'in' | 'not in'
  | 'like' | 'ilike' | 'not like' | 'not ilike'
  | 'is null' | 'is not null'
  | 'between' | 'not between'
  | 'child_of' | 'parent_of'

export type DomainLeaf = [field: string, operator: ComparisonOperator, value: any]

export interface DomainAND { AND: DomainExpression[] }
export interface DomainOR  { OR: DomainExpression[] }
export interface DomainNOT { NOT: DomainExpression }

export type DomainExpression = DomainLeaf | DomainAND | DomainOR | DomainNOT
export type Domain = DomainExpression[] | DomainExpression

export interface DomainContext {
  userId?: string
  companyId?: string
  now?: Date
  record?: Record<string, any>
  [key: string]: any
}

// ===== Type Guards =====

function isLeaf(expr: any): expr is DomainLeaf {
  return Array.isArray(expr) && expr.length >= 2 && typeof expr[0] === 'string' && typeof expr[1] === 'string'
}

function isAND(expr: any): expr is DomainAND {
  return typeof expr === 'object' && expr !== null && !Array.isArray(expr) && 'AND' in expr
}

function isOR(expr: any): expr is DomainOR {
  return typeof expr === 'object' && expr !== null && !Array.isArray(expr) && 'OR' in expr
}

function isNOT(expr: any): expr is DomainNOT {
  return typeof expr === 'object' && expr !== null && !Array.isArray(expr) && 'NOT' in expr
}

// ===== Variable Resolution =====

const DATE_EXPR_RE = /^\$(today|now|current_month_start|current_month_end|current_year_start|current_year_end)\s*([+-]\s*\d+\s*[dhms])?$/
const UNIT_MS: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1_000 }

function resolveVariable(v: any, ctx: DomainContext): any {
  if (typeof v !== 'string' || !v.startsWith('$')) return v

  switch (v) {
    case '$user_id': return ctx.userId ?? null
    case '$company_id': return ctx.companyId ?? null
    case '$true': return true
    case '$false': return false
  }

  const match = v.match(DATE_EXPR_RE)
  if (match) {
    const now = ctx.now || new Date()
    let base: Date
    switch (match[1]) {
      case 'today': base = new Date(now); base.setHours(0, 0, 0, 0); break
      case 'now': base = new Date(now); break
      case 'current_month_start': base = new Date(now.getFullYear(), now.getMonth(), 1); break
      case 'current_month_end': base = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999); break
      case 'current_year_start': base = new Date(now.getFullYear(), 0, 1); break
      case 'current_year_end': base = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999); break
      default: base = new Date(now)
    }
    if (match[2]) {
      const s = match[2].replace(/\s/g, '')
      const sign = s[0] === '-' ? -1 : 1
      const offset = parseInt(s.slice(1, -1), 10) * (UNIT_MS[s.slice(-1)] || 0) * sign
      return new Date(base.getTime() + offset)
    }
    return base
  }

  const key = v.slice(1)
  return ctx[key] ?? v
}

function resolveInterpolation(value: any, record: Record<string, any>): any {
  if (typeof value !== 'string') return value
  if (value.startsWith('{') && value.endsWith('}')) {
    return record[value.slice(1, -1)] ?? null
  }
  return value
}

// ===== DomainEngine =====

/**
 * Model-level domain engine for the frontend.
 * All field components and views use this single engine.
 */
export const DomainEngine = {

  /** Evaluate a domain against a record. Returns true if record matches. */
  evaluate(domain: Domain, record: Record<string, any>, context: DomainContext = {}): boolean {
    if (this.isEmpty(domain)) return true
    return evalExpr(normalize(domain), record, context)
  },

  /** Check if a domain is empty (matches all). */
  isEmpty(domain: Domain): boolean {
    if (!domain) return true
    if (Array.isArray(domain) && domain.length === 0) return true
    const n = normalize(domain)
    if (isAND(n) && n.AND.length === 0) return true
    return false
  },

  /** Deep-walk and replace {fieldName} tokens with record values. */
  interpolate(domain: Domain, record: Record<string, any>): Domain {
    if (Array.isArray(domain)) {
      if (isLeaf(domain)) return interpolateLeaf(domain, record)
      return domain.map(expr => interpolateExpr(expr, record))
    }
    return interpolateExpr(domain as DomainExpression, record) as Domain
  },

  /** Combine domains with AND. */
  AND(...domains: Domain[]): DomainExpression {
    return { AND: domains.map(normalize) }
  },

  /** Combine domains with OR. */
  OR(...domains: Domain[]): DomainExpression {
    return { OR: domains.map(normalize) }
  },

  /** Negate a domain. */
  NOT(domain: Domain): DomainExpression {
    return { NOT: normalize(domain) }
  },

  /** Serialize domain for API query param. */
  toQueryParam(domain: Domain): string {
    return JSON.stringify(domain)
  },
}

// ===== Internal Helpers =====

function normalize(domain: Domain): DomainExpression {
  if (Array.isArray(domain)) {
    if (domain.length === 0) return { AND: [] }
    if (isLeaf(domain)) return domain as DomainLeaf
    return { AND: domain as DomainExpression[] }
  }
  return domain as DomainExpression
}

function evalExpr(expr: DomainExpression, rec: Record<string, any>, ctx: DomainContext): boolean {
  if (isLeaf(expr)) return evalLeaf(expr, rec, ctx)
  if (isAND(expr)) return expr.AND.every(e => evalExpr(e, rec, ctx))
  if (isOR(expr)) return expr.OR.some(e => evalExpr(e, rec, ctx))
  if (isNOT(expr)) return !evalExpr(expr.NOT, rec, ctx)
  return true
}

function evalLeaf(leaf: DomainLeaf, rec: Record<string, any>, ctx: DomainContext): boolean {
  const [fieldPath, operator, rawValue] = leaf
  const fv = resolveFieldValue(fieldPath, rec)
  let value = resolveVal(rawValue, ctx, rec)

  switch (operator) {
    case '=':       return fv == value // eslint-disable-line eqeqeq
    case '!=':      return fv != value // eslint-disable-line eqeqeq
    case '>':       return fv > value
    case '<':       return fv < value
    case '>=':      return fv >= value
    case '<=':      return fv <= value
    case 'in':      return Array.isArray(value) && value.includes(fv)
    case 'not in':  return Array.isArray(value) && !value.includes(fv)
    case 'like':    return typeof fv === 'string' && matchLike(fv, String(value), false)
    case 'ilike':   return typeof fv === 'string' && matchLike(fv, String(value), true)
    case 'not like':  return typeof fv !== 'string' || !matchLike(fv, String(value), false)
    case 'not ilike': return typeof fv !== 'string' || !matchLike(fv, String(value), true)
    case 'is null':     return fv == null
    case 'is not null': return fv != null
    case 'between':     return Array.isArray(value) && value.length >= 2 && fv >= value[0] && fv <= value[1]
    case 'not between': return Array.isArray(value) && value.length >= 2 && (fv < value[0] || fv > value[1])
    case 'child_of':
    case 'parent_of':   return true // server-only operators
    default:            return true
  }
}

function resolveFieldValue(path: string, rec: Record<string, any>): any {
  if (!path.includes('.')) return rec?.[path]
  return path.split('.').reduce((o, k) => o?.[k], rec as any)
}

function resolveVal(value: any, ctx: DomainContext, rec: Record<string, any>): any {
  if (typeof value === 'string' && value.startsWith('$')) return resolveVariable(value, ctx)
  if (typeof value === 'string' && value.startsWith('{') && value.endsWith('}')) return resolveInterpolation(value, rec)
  if (Array.isArray(value)) return value.map(v => resolveVal(v, ctx, rec))
  return value
}

function matchLike(str: string, pattern: string, ci: boolean): boolean {
  const s = ci ? str.toLowerCase() : str
  const p = ci ? pattern.toLowerCase() : pattern
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = escaped.replace(/%/g, '.*').replace(/_/g, '.')
  return new RegExp(`^${regex}$`).test(s)
}

function interpolateLeaf(leaf: DomainLeaf, record: Record<string, any>): DomainLeaf {
  const [field, op, value] = leaf
  return [field, op, resolveInterpolation(value, record)]
}

function interpolateExpr(expr: DomainExpression, record: Record<string, any>): DomainExpression {
  if (isLeaf(expr)) return interpolateLeaf(expr, record)
  if (isAND(expr)) return { AND: expr.AND.map(e => interpolateExpr(e, record)) }
  if (isOR(expr)) return { OR: expr.OR.map(e => interpolateExpr(e, record)) }
  if (isNOT(expr)) return { NOT: interpolateExpr(expr.NOT, record) }
  return expr
}
