/**
 * Buildlish Domain Expression DSL — Type Definitions
 *
 * A type-safe, composable domain expression system superior to Odoo's Polish notation.
 *
 * Simple:    [['status', '=', 'active'], ['type', '=', 'lead']]
 * OR:        { OR: [['status', '=', 'active'], ['type', '=', 'lead']] }
 * Complex:   { AND: [['status', '!=', 'archived'], { OR: [['p', '=', 'high'], ['p', '=', 'urgent']] }] }
 * Negation:  { NOT: ['is_test', '=', true] }
 * Dates:     ['created_at', '>=', '$today - 30d']
 * Relations: ['customerId.country.code', '=', 'SA']
 */

// ===== Operators =====

export type ComparisonOperator =
  | '='
  | '!='
  | '>'
  | '<'
  | '>='
  | '<='
  | 'in'
  | 'not in'
  | 'like'
  | 'ilike'
  | 'not like'
  | 'not ilike'
  | 'is null'
  | 'is not null'
  | 'between'
  | 'not between'
  | 'child_of'
  | 'parent_of'

// ===== Leaf Condition =====

/**
 * A leaf condition: [field, operator, value].
 *
 * Field supports dot notation for relations: 'customerId.country.code'
 * For 'is null'/'is not null', value is ignored (convention: use `true`).
 * For 'between'/'not between', value is a 2-element array [low, high].
 * For 'in'/'not in', value is an array.
 * For 'child_of'/'parent_of', value is the ancestor/descendant ID.
 */
export type DomainLeaf = [field: string, operator: ComparisonOperator, value: DomainValue]

export type DomainValue =
  | string
  | number
  | boolean
  | null
  | Date
  | string[]
  | number[]
  | [any, any]

// ===== Composite Nodes =====

export interface DomainAND {
  AND: DomainExpression[]
}

export interface DomainOR {
  OR: DomainExpression[]
}

export interface DomainNOT {
  NOT: DomainExpression
}

/**
 * A single domain expression: either a leaf condition or a boolean combinator.
 */
export type DomainExpression = DomainLeaf | DomainAND | DomainOR | DomainNOT

/**
 * A complete domain: can be a flat array of expressions (implicit AND, backward compatible),
 * or a single expression node.
 */
export type Domain = DomainExpression[] | DomainExpression

// ===== Context =====

export interface DomainContext {
  userId?: string
  companyId?: string
  departmentId?: string
  branchId?: string
  tenantId?: string
  groups?: string[]
  locale?: string
  now?: Date
  /** Record data for {fieldName} interpolation */
  record?: Record<string, any>
  [key: string]: any
}

// ===== SQL Result =====

export interface DomainSQLResult {
  where: string
  params: any[]
  joins: string[]
  paramOffset: number
}

// ===== Validation =====

export interface ValidationError {
  path: string
  message: string
}

export interface ValidationResult {
  valid: boolean
  errors: ValidationError[]
}

// ===== Type Guards =====

export function isDomainLeaf(expr: any): expr is DomainLeaf {
  return Array.isArray(expr) && expr.length >= 2 && typeof expr[0] === 'string' && typeof expr[1] === 'string'
}

export function isDomainAND(expr: any): expr is DomainAND {
  return typeof expr === 'object' && expr !== null && !Array.isArray(expr) && 'AND' in expr
}

export function isDomainOR(expr: any): expr is DomainOR {
  return typeof expr === 'object' && expr !== null && !Array.isArray(expr) && 'OR' in expr
}

export function isDomainNOT(expr: any): expr is DomainNOT {
  return typeof expr === 'object' && expr !== null && !Array.isArray(expr) && 'NOT' in expr
}

export function isDomain(value: any): value is Domain {
  if (Array.isArray(value)) return true
  if (typeof value === 'object' && value !== null) {
    return 'AND' in value || 'OR' in value || 'NOT' in value
  }
  return false
}
