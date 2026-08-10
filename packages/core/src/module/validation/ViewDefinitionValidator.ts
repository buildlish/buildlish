import type { ValidationIssue } from './types'
import { ModelResolver } from './ModelResolver'
import { validateDomain } from '../../domain/validators'

const VALID_VIEW_TYPES = new Set([
  // Core
  'list', 'form', 'modal', 'search', 'dashboard', 'report',
  // Board / grouped
  'kanban', 'board',
  // Date-driven
  'calendar', 'timeline', 'gantt', 'roadmap', 'heatmap',
  // Media / visual
  'gallery', 'box', 'card', 'map',
  // Hierarchy
  'tree', 'hierarchy', 'org_chart', 'mindmap',
  // Activity / streams
  'activity', 'stream', 'inbox', 'chat', 'thread',
  // Analytics
  'pivot', 'graph', 'funnel', 'workload',
  // Rich content
  'doc', 'page', 'whiteboard', 'embed',
  // Editable grid
  'table', 'spreadsheet',
])

const WIDGET_ONLY_FIELDS = new Set(['chatter', '__separator__'])

const SYSTEM_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at',
  'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt',
])

/**
 * Extract the field name from an orderBy entry, tolerating the
 * direction syntaxes used across the codebase:
 *   "name"          → name
 *   "-name"         → name   (leading minus = descending)
 *   "name DESC"     → name   (SQL style)
 *   "name:asc"      → name   (colon style)
 */
function parseOrderByField(item: string): string {
  return item.trim().replace(/^[-+]/, '').split(/[\s:]+/)[0]
}

export class ViewDefinitionValidator {
  /**
   * @param knownTables Optional set of every table name declared by
   *   any discovered module (loaded or not). Lets the relation check
   *   distinguish a real typo (no module declares the table) from a
   *   valid cross-module relation whose module simply isn't loaded
   *   in this environment (e.g. sms → commerce_orders).
   */
  static validate(views: any[], knownTables?: Set<string>): ValidationIssue[] {
    const issues: ValidationIssue[] = []
    const seenIds = new Set<string>()

    for (let i = 0; i < views.length; i++) {
      const view = views[i]

      if (!view.id || typeof view.id !== 'string') {
        issues.push({ severity: 'error', category: 'view', path: `views[${i}].id`, message: 'View is missing required "id"' })
        continue
      }

      if (seenIds.has(view.id)) {
        issues.push({ severity: 'error', category: 'view', path: `views[${view.id}].id`, message: `Duplicate view id: "${view.id}"` })
      }
      seenIds.add(view.id)

      const p = `views[${view.id}]`
      const def = view.definition || view

      // Type
      const viewType = view.type || def.type
      if (!viewType || !VALID_VIEW_TYPES.has(viewType)) {
        issues.push({ severity: 'error', category: 'view', path: `${p}.type`, message: `Invalid view type: "${viewType}"` })
      }

      // Model
      const modelName = view.model || def.model
      if (!modelName) {
        issues.push({ severity: 'error', category: 'view', path: `${p}.model`, message: 'View is missing required "model"' })
        continue
      }

      // Extension views: skip field validation (they patch a parent)
      if (view.inherit_id || view.mode === 'extension') continue

      const resolved = ModelResolver.resolve(modelName)
      if (!resolved) {
        issues.push({ severity: 'error', category: 'view', path: `${p}.model`, message: `Model "${modelName}" not found in ModelRegistry` })
        continue
      }

      const { schema } = resolved

      // Fields
      if (def.fields && typeof def.fields === 'object') {
        this.validateFields(def.fields, schema, p, issues, knownTables)
      }

      // Layout
      if (def.layout) {
        this.validateLayout(def.layout, def.fields || {}, schema, p, issues)
      }

      // Domain
      if (def.domain) {
        this.validateDomainExpr(def.domain, schema, `${p}.domain`, issues)
      }

      // Filters
      if (def.filters && Array.isArray(def.filters)) {
        for (let f = 0; f < def.filters.length; f++) {
          const filter = def.filters[f]
          if (filter.domain) {
            this.validateDomainExpr(filter.domain, schema, `${p}.filters[${f}].domain`, issues)
          }
          if (filter.field && !schema[filter.field] && !SYSTEM_FIELDS.has(filter.field)) {
            issues.push({ severity: 'warning', category: 'view', path: `${p}.filters[${f}].field`, message: `Filter field "${filter.field}" not found in model schema` })
          }
        }
      }

      // Header
      if (def.header) {
        this.validateHeader(def.header, resolved, p, issues)
      }

      // OrderBy
      if (def.orderBy && Array.isArray(def.orderBy)) {
        for (const item of def.orderBy) {
          const fieldName = typeof item === 'string' ? parseOrderByField(item) : null
          if (fieldName && !schema[fieldName] && !SYSTEM_FIELDS.has(fieldName)) {
            issues.push({ severity: 'warning', category: 'view', path: `${p}.orderBy`, message: `orderBy field "${fieldName}" not found in model schema` })
          }
        }
      }

      // GroupBy
      if (def.groupBy) {
        const groupByArr = Array.isArray(def.groupBy) ? def.groupBy : [def.groupBy]
        for (const g of groupByArr) {
          if (typeof g === 'string' && !schema[g] && !SYSTEM_FIELDS.has(g)) {
            issues.push({ severity: 'warning', category: 'view', path: `${p}.groupBy`, message: `groupBy field "${g}" not found in model schema` })
          }
        }
      }
    }

    return issues
  }

  private static validateFields(
    fields: Record<string, any>,
    schema: Record<string, any>,
    prefix: string,
    issues: ValidationIssue[],
    knownTables?: Set<string>,
  ): void {
    for (const [fieldName, fieldDef] of Object.entries(fields)) {
      if (WIDGET_ONLY_FIELDS.has(fieldName)) continue
      if (SYSTEM_FIELDS.has(fieldName)) continue

      const schemaDef = schema[fieldName]
      // one2many and many2many fields are virtual — they exist only in the view definition
      // and are not stored in the model's DB schema, so skip the "not found" warning for them.
      const viewFieldType = typeof fieldDef === 'object' ? fieldDef?.type : undefined
      if (!schemaDef) {
        if (viewFieldType === 'one2many' || viewFieldType === 'many2many') continue
        issues.push({ severity: 'warning', category: 'view', path: `${prefix}.fields.${fieldName}`, message: `Field "${fieldName}" not found in model schema` })
        continue
      }

      // many2one relation check
      const fieldType = fieldDef?.type || schemaDef?.type
      if (fieldType === 'many2one' || schemaDef?.reference) {
        const relation = fieldDef?.relation || schemaDef?.reference?.table
        if (!relation) {
          issues.push({ severity: 'warning', category: 'view', path: `${prefix}.fields.${fieldName}`, message: `many2one field "${fieldName}" is missing "relation" property` })
        } else {
          const relModel = ModelResolver.resolve(relation)
          // Not in the live registry — but if some discovered module
          // declares this table, it's a valid cross-module relation
          // whose module just isn't loaded here, not a typo.
          if (!relModel && !(knownTables && knownTables.has(relation))) {
            issues.push({ severity: 'warning', category: 'view', path: `${prefix}.fields.${fieldName}.relation`, message: `Relation "${relation}" not found in ModelRegistry` })
          }
        }
      }
    }
  }

  private static validateLayout(
    layout: any,
    viewFields: Record<string, any>,
    schema: Record<string, any>,
    prefix: string,
    issues: ValidationIssue[],
  ): void {
    const checkFields = (fields: string[], groupPath: string) => {
      for (const f of fields) {
        if (WIDGET_ONLY_FIELDS.has(f) || SYSTEM_FIELDS.has(f)) continue
        if (!viewFields[f] && !schema[f]) {
          issues.push({ severity: 'warning', category: 'view', path: `${groupPath}.fields`, message: `Layout references field "${f}" not found in view fields or model schema` })
        }
      }
    }

    const checkGroups = (groups: any[], basePath: string) => {
      if (!Array.isArray(groups)) return
      for (let g = 0; g < groups.length; g++) {
        const group = groups[g]
        if (group?.fields && Array.isArray(group.fields)) {
          checkFields(group.fields, `${basePath}[${g}]`)
        }
      }
    }

    if (layout.header) checkGroups(layout.header, `${prefix}.layout.header`)
    if (layout.footer) checkGroups(layout.footer, `${prefix}.layout.footer`)
    if (layout.tabs && Array.isArray(layout.tabs)) {
      for (let t = 0; t < layout.tabs.length; t++) {
        const tab = layout.tabs[t]
        if (tab?.groups) {
          checkGroups(tab.groups, `${prefix}.layout.tabs[${t}].groups`)
        }
      }
    }
  }

  private static validateHeader(
    header: any,
    _resolved: { schema: Record<string, any>; modelClass: any },
    prefix: string,
    issues: ValidationIssue[],
  ): void {
    // header.actions — array of action code strings OR inline action objects
    if (header.actions && Array.isArray(header.actions)) {
      for (let a = 0; a < header.actions.length; a++) {
        const action = header.actions[a]
        if (typeof action === 'string') {
          if (!action || action.trim() === '') {
            issues.push({ severity: 'error', category: 'view', path: `${prefix}.header.actions[${a}]`, message: 'Empty action code in header.actions' })
          }
        } else if (typeof action === 'object' && action !== null) {
          // Inline action object — must have id or code, and name
          const code = action.id || action.code
          if (!code) {
            issues.push({ severity: 'error', category: 'view', path: `${prefix}.header.actions[${a}]`, message: 'Inline action missing "id" or "code"' })
          }
          if (!action.name) {
            issues.push({ severity: 'warning', category: 'view', path: `${prefix}.header.actions[${a}]`, message: 'Inline action missing "name"' })
          }
        } else {
          issues.push({ severity: 'error', category: 'view', path: `${prefix}.header.actions[${a}]`, message: 'Invalid action entry — expected string or object' })
        }
      }
    }

    // header.smartButtons — array of button definitions
    if (header.smartButtons && Array.isArray(header.smartButtons)) {
      for (let b = 0; b < header.smartButtons.length; b++) {
        const btn = header.smartButtons[b]
        const bPath = `${prefix}.header.smartButtons[${b}]`

        if (btn.model) {
          const btnModel = ModelResolver.resolve(btn.model)
          if (!btnModel) {
            issues.push({ severity: 'warning', category: 'view', path: `${bPath}.model`, message: `Smart button model "${btn.model}" not found` })
          } else if (btn.domain) {
            this.validateDomainExpr(btn.domain, btnModel.schema, `${bPath}.domain`, issues)
          }
        }
      }
    }
  }

  private static validateDomainExpr(
    domain: any,
    schema: Record<string, any>,
    path: string,
    issues: ValidationIssue[],
  ): void {
    try {
      const result = validateDomain(domain, schema, ModelResolver.getSchemaResolver())
      for (const err of result.errors) {
        issues.push({ severity: 'warning', category: 'view', path: `${path}${err.path ? '.' + err.path : ''}`, message: err.message })
      }
    } catch {
      issues.push({ severity: 'warning', category: 'view', path, message: 'Failed to validate domain expression' })
    }
  }
}
