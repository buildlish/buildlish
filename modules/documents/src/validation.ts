/**
 * Declarative validation engine for Document uploads.
 *
 * Reads the DocumentType.validationRules + fieldSchema, evaluates them
 * against the freshly-uploaded Document + its DocumentFieldValue set,
 * writes the outcome onto the Document.validationState and
 * validationIssues, and per-field validationState on the field-value row.
 *
 * Rule shapes supported (declarative — no eval, no user JS):
 *   { kind: 'field_value', field: 'expiry_date', op: '>', expr: 'today + 180d', severity: 'error', message: '...' }
 *   { kind: 'field_present', field: 'iban', severity: 'error' }
 *   { kind: 'file_size', op: '<', value: 10485760, severity: 'error' }
 *   { kind: 'mime_type', oneOf: ['application/pdf','image/*'], severity: 'error' }
 *   { kind: 'regex_match', field: 'passport_number', expression: '^[A-Z0-9]{6,12}$', severity: 'error' }
 *
 * Expressions in `expr`:
 *   today | now | today + 180d | today - 90d | $field_key
 */
import { ModelRegistry, logger } from '@buildlish/core'

export type Severity = 'info' | 'warning' | 'error'

export interface ValidationIssue {
  rule: string
  field?: string
  severity: Severity
  message: string
  expected?: any
  actual?: any
  autoFixed?: boolean
}

export interface ValidationOutcome {
  state: 'passed' | 'warnings' | 'failed'
  issues: ValidationIssue[]
}

// ─── Expression evaluator (limited DSL) ────────────────────────────
const dayMs = 86400000
const parseDuration = (s: string): number => {
  const m = s.trim().match(/^([+-]?\d+)\s*([dhm])$/i)
  if (!m) throw new Error(`bad duration: ${s}`)
  const n = parseInt(m[1], 10)
  const unit = m[2].toLowerCase()
  return unit === 'd' ? n * dayMs : unit === 'h' ? n * 3600000 : n * 60000
}

const evalExpr = (expr: any, fields: Record<string, any>): any => {
  if (expr === null || expr === undefined) return expr
  if (typeof expr !== 'string') return expr
  const s = expr.trim()

  // Direct field reference
  if (s.startsWith('$')) return fields[s.slice(1)]

  // today / now
  if (s === 'today') {
    const d = new Date(); d.setHours(0, 0, 0, 0); return d
  }
  if (s === 'now') return new Date()

  // today ± Nd
  const tm = s.match(/^(today|now)\s*([+-])\s*(\d+\s*[dhm])$/i)
  if (tm) {
    const base = tm[1].toLowerCase() === 'today'
      ? (() => { const d = new Date(); d.setHours(0,0,0,0); return d })()
      : new Date()
    const delta = parseDuration(tm[3]) * (tm[2] === '-' ? -1 : 1)
    return new Date(base.getTime() + delta)
  }

  // Literal ISO date
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s)
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return new Date(s)

  // Literal number
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)
  return s
}

const compare = (a: any, op: string, b: any): boolean => {
  const norm = (v: any) => (v instanceof Date ? v.getTime() : v)
  const x = norm(a), y = norm(b)
  switch (op) {
    case '>':  return x > y
    case '>=': return x >= y
    case '<':  return x < y
    case '<=': return x <= y
    case '==':
    case '=':  return x === y
    case '!=': return x !== y
    case 'in':       return Array.isArray(b) && b.includes(a)
    case 'not_in':   return Array.isArray(b) && !b.includes(a)
    case 'matches':  return typeof a === 'string' && new RegExp(b).test(a)
    default:
      throw new Error(`unsupported op: ${op}`)
  }
}

const matchesMime = (mime: string, pattern: string): boolean => {
  if (pattern === '*' || pattern === '*/*') return true
  if (pattern.endsWith('/*')) return mime.startsWith(pattern.slice(0, -1))
  return mime === pattern
}

// ─── Engine ────────────────────────────────────────────────────────
interface DocLike {
  id: string
  typeId?: string
  mimeType?: string
  fileSize?: number
  pageCount?: number
}

export async function validateDocument(documentId: string): Promise<ValidationOutcome> {
  const D = ModelRegistry.getAllModels().get('doc_documents')
  const T = ModelRegistry.getAllModels().get('doc_types')
  const F = ModelRegistry.getAllModels().get('doc_document_field_values')
  if (!D || !T) {
    logger.warn('[documents.validation] models not registered')
    return { state: 'passed', issues: [] }
  }

  const doc: any = (await D.findAll({ where: { id: documentId }, limit: 1 }))[0]
  if (!doc) throw new Error(`[validation] document ${documentId} not found`)
  if (!doc.typeId) return { state: 'passed', issues: [] }   // untyped doc — skip

  const type: any = (await T.findAll({ where: { id: doc.typeId }, limit: 1 }))[0]
  if (!type) return { state: 'passed', issues: [] }

  const fields: Record<string, any> = {}
  if (F) {
    const rows: any[] = await F.findAll({ where: { documentId, isCurrent: true } })
    for (const r of rows) {
      switch (r.valueType) {
        case 'date':     fields[r.fieldKey] = r.valueDate; break
        case 'datetime': fields[r.fieldKey] = r.valueDatetime; break
        case 'boolean':  fields[r.fieldKey] = !!r.valueBoolean; break
        case 'integer':  fields[r.fieldKey] = r.valueInteger; break
        case 'decimal':
        case 'number':
        case 'currency_amount': fields[r.fieldKey] = Number(r.valueNumber); break
        case 'json':     fields[r.fieldKey] = r.valueJson; break
        case 'enum':     fields[r.fieldKey] = r.valueEnumCode; break
        default:         fields[r.fieldKey] = r.valueString
      }
    }
  }

  const issues: ValidationIssue[] = []

  // 1) Required fields per fieldSchema
  const schema = Array.isArray(type.fieldSchema) ? type.fieldSchema : []
  for (const f of schema) {
    if (f.required && (fields[f.key] === undefined || fields[f.key] === null || fields[f.key] === '')) {
      issues.push({ rule: 'field_present', field: f.key, severity: 'error', message: `Required field missing: ${f.label || f.key}` })
    }
    if (f.regex && typeof fields[f.key] === 'string' && !new RegExp(f.regex).test(fields[f.key])) {
      issues.push({ rule: 'regex_match', field: f.key, severity: 'error', message: `Value for ${f.label || f.key} doesn't match expected format` })
    }
  }

  // 2) Custom validationRules
  const rules = Array.isArray(type.validationRules) ? type.validationRules : []
  for (const r of rules) {
    try {
      switch (r.kind) {
        case 'field_value': {
          const a = fields[r.field]
          const b = evalExpr(r.expr, fields)
          if (a === undefined) {
            if (r.severity !== 'info') {
              issues.push({ rule: 'field_value', field: r.field, severity: r.severity || 'warning', message: r.message || `Cannot evaluate ${r.field}` })
            }
            break
          }
          if (!compare(a, r.op, b)) {
            issues.push({ rule: 'field_value', field: r.field, severity: r.severity || 'error', message: r.message || `Failed: ${r.field} ${r.op} ${r.expr}`, actual: a, expected: b })
          }
          break
        }
        case 'field_present': {
          if (fields[r.field] === undefined || fields[r.field] === null || fields[r.field] === '') {
            issues.push({ rule: 'field_present', field: r.field, severity: r.severity || 'error', message: r.message || `Missing: ${r.field}` })
          }
          break
        }
        case 'file_size': {
          if (typeof doc.fileSize === 'number' && !compare(doc.fileSize, r.op, r.value)) {
            issues.push({ rule: 'file_size', severity: r.severity || 'error', message: r.message || `File size ${doc.fileSize} fails ${r.op} ${r.value}`, actual: doc.fileSize, expected: r.value })
          }
          break
        }
        case 'mime_type': {
          if (typeof doc.mimeType === 'string') {
            const ok = (r.oneOf || [r.value]).some((p: string) => matchesMime(doc.mimeType, p))
            if (!ok) issues.push({ rule: 'mime_type', severity: r.severity || 'error', message: r.message || `MIME type ${doc.mimeType} not allowed`, actual: doc.mimeType, expected: r.oneOf || r.value })
          }
          break
        }
        case 'regex_match': {
          const a = fields[r.field]
          if (typeof a === 'string' && !new RegExp(r.expression).test(a)) {
            issues.push({ rule: 'regex_match', field: r.field, severity: r.severity || 'error', message: r.message || `${r.field} doesn't match pattern` })
          }
          break
        }
        case 'page_count_range': {
          if (typeof doc.pageCount === 'number') {
            if (r.min !== undefined && doc.pageCount < r.min) {
              issues.push({ rule: 'page_count_range', severity: r.severity || 'error', message: r.message || `Too few pages (${doc.pageCount} < ${r.min})` })
            }
            if (r.max !== undefined && doc.pageCount > r.max) {
              issues.push({ rule: 'page_count_range', severity: r.severity || 'error', message: r.message || `Too many pages (${doc.pageCount} > ${r.max})` })
            }
          }
          break
        }
        default:
          logger.warn(`[documents.validation] unknown rule kind: ${r.kind}`)
      }
    } catch (err: any) {
      logger.warn(`[documents.validation] rule eval failed`, { rule: r, error: err?.message })
    }
  }

  const hasError   = issues.some((i) => i.severity === 'error')
  const hasWarning = issues.some((i) => i.severity === 'warning')
  const state: ValidationOutcome['state'] = hasError ? 'failed' : hasWarning ? 'warnings' : 'passed'

  await D.update(documentId, { validationState: state, validationIssues: issues })
  return { state, issues }
}
