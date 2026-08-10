import { ModelRegistry } from './registry'

/**
 * Lookup table for abbreviations and special formatting.
 * Keys are lowercase words; values are their proper display form.
 */
const ABBREVIATIONS: Record<string, string> = {
  llc: 'LLC',
  url: 'URL',
  html: 'HTML',
  json: 'JSON',
  xml: 'XML',
  api: 'API',
  css: 'CSS',
  cta: 'CTA',
  faq: 'FAQ',
  ltr: 'LTR',
  rtl: 'RTL',
  sms: 'SMS',
  id: 'ID',
  uuid: 'UUID',
  ip: 'IP',
  smtp: 'SMTP',
  imap: 'IMAP',
  pdf: 'PDF',
  csv: 'CSV',
  uom: 'UoM',
}

/**
 * Convert a snake_case enum value to a human-friendly Title Case label.
 * Handles abbreviations via ABBREVIATIONS lookup.
 *
 * Examples:
 *   'sole_proprietorship' → 'Sole Proprietorship'
 *   'in_progress'         → 'In Progress'
 *   'llc'                 → 'LLC'
 *   'social_media'        → 'Social Media'
 *   'nonprofit'           → 'Nonprofit'
 */
export function enumValueToLabel(value: string | null | undefined): string {
  // A model with a malformed enum schema (e.g. an array containing
  // `null`) shouldn't crash the entire /api/views response — the rest
  // of the view catalog is fine, so fall back to an empty label and
  // let the malformed value bubble up as a no-op rather than a 500.
  if (value == null) return ''
  const str = String(value)

  // Check full value first (e.g. 'llc' → 'LLC')
  if (ABBREVIATIONS[str.toLowerCase()]) return ABBREVIATIONS[str.toLowerCase()]!

  return str
    .split('_')
    .map(word => {
      const lower = word.toLowerCase()
      return ABBREVIATIONS[lower] || (word.charAt(0).toUpperCase() + word.slice(1))
    })
    .join(' ')
}

/**
 * Generate selection tuples from a model schema enum field definition.
 * Priority: field.selection (explicit overrides) > auto-generate from field.enum
 */
function generateSelectionFromSchema(schemaDef: any): [string, string][] | null {
  if (schemaDef.selection && Array.isArray(schemaDef.selection) && schemaDef.selection.length > 0) {
    return schemaDef.selection
  }

  if (schemaDef.enum && Array.isArray(schemaDef.enum)) {
    // Drop null/undefined entries before mapping — a malformed enum
    // schema otherwise blows up the entire enrichment path. The
    // upstream model is wrong; surface the bad data by skipping it
    // rather than 500-ing the whole /api/views fetch.
    return schemaDef.enum
      .filter((v: unknown) => v != null)
      .map((value: string) => [value, enumValueToLabel(value)] as [string, string])
  }

  return null
}

/**
 * Cached model class lookup — avoids O(n) iteration on every view enrichment.
 * Cache is rebuilt when the registry size changes (new models registered).
 */
let _modelLookupCache: Map<string, any> | null = null
let _modelLookupSize = 0

function buildModelLookupCache(): Map<string, any> {
  const models = ModelRegistry.getAllModels()
  const cache = new Map<string, any>()

  for (const [tableName, modelClass] of models) {
    // Index by class name (PascalCase)
    if (modelClass.name) {
      cache.set(modelClass.name, modelClass)
      cache.set(modelClass.name.toLowerCase(), modelClass)
    }
    // Index by table name
    cache.set(tableName, modelClass)
    cache.set(tableName.toLowerCase(), modelClass)
    // Index by getTableName() result
    if (typeof modelClass.getTableName === 'function') {
      try {
        const tn = modelClass.getTableName()
        if (tn) {
          cache.set(tn, modelClass)
          cache.set(tn.toLowerCase(), modelClass)
        }
      } catch {}
    }
  }

  return cache
}

/**
 * Resolve a view definition model name (PascalCase like "Company" or "CrmLead")
 * to a registered model class. Uses a cached lookup Map for O(1) resolution.
 */
function resolveModelClass(modelName: string): any | undefined {
  const models = ModelRegistry.getAllModels()

  // Rebuild cache if registry size changed (new models added)
  if (!_modelLookupCache || models.size !== _modelLookupSize) {
    _modelLookupCache = buildModelLookupCache()
    _modelLookupSize = models.size
  }

  // O(1) lookups instead of O(n) iterations
  return _modelLookupCache.get(modelName)
    || _modelLookupCache.get(modelName.toLowerCase())
    || _modelLookupCache.get(modelName.toLowerCase() + 's')
    || undefined
}

/**
 * Enriches a view definition by auto-populating `selection` on enum fields
 * that don't already have one, using the model schema as source of truth.
 *
 * Returns a new object — does not mutate the original.
 */
export function enrichViewDefinition(definition: any): any {
  if (!definition || !definition.model || !definition.fields) {
    return definition
  }

  const ModelClass = resolveModelClass(definition.model)
  if (!ModelClass || !ModelClass.schema) {
    return definition
  }

  const schema = ModelClass.schema

  // Deep clone to avoid mutating DB-cached objects
  const enriched = structuredClone(definition)

  for (const [fieldName, fieldDef] of Object.entries(enriched.fields) as [string, any][]) {
    // Find the corresponding schema field
    const schemaDef = schema[fieldName]

    // Propagate type from model schema if view definition omits it
    if (!fieldDef.type && schemaDef?.type) {
      fieldDef.type = schemaDef.type === 'enum' ? 'selection' : schemaDef.type
    }

    // Propagate relation from model schema for many2one/relation fields
    if (schemaDef?.reference?.table && !fieldDef.relation) {
      fieldDef.relation = schemaDef.reference.table
    }

    // Propagate translate flag from model schema to view definition
    if (schemaDef?.translate) {
      fieldDef.translate = true
    }

    // Propagate computed/virtual as readonly for frontend
    if (schemaDef?.compute) {
      fieldDef.readonly = true
      if (schemaDef.virtual) {
        fieldDef.virtual = true
      }
    }

    // Propagate domain filter from model schema (e.g., [['status', '=', 'active']])
    if (schemaDef?.domain && !fieldDef.domain) {
      fieldDef.domain = schemaDef.domain
    }

    // Propagate the model-level default into the view so create-mode
    // forms can pre-populate (e.g. status='active', isActive=true,
    // kind='individual'). The view can still override by setting its
    // own `default`. SQL-function defaults like CURRENT_TIMESTAMP /
    // gen_random_uuid() are server-side concerns and shouldn't leak
    // into the client form.
    if (
      fieldDef.default === undefined &&
      schemaDef?.default !== undefined &&
      typeof schemaDef.default !== 'function' &&
      !(typeof schemaDef.default === 'string' && /^(CURRENT_|gen_random_)/i.test(schemaDef.default))
    ) {
      fieldDef.default = schemaDef.default
    }

    // Skip if view field already has explicit selection
    if (fieldDef.selection && Array.isArray(fieldDef.selection) && fieldDef.selection.length > 0) {
      continue
    }

    if (!schemaDef || schemaDef.type !== 'enum') {
      continue
    }

    // Generate selection from model schema
    const selection = generateSelectionFromSchema(schemaDef)
    if (selection) {
      fieldDef.selection = selection
      // Ensure type is 'selection' for frontend compatibility
      if (fieldDef.type === 'enum') {
        fieldDef.type = 'selection'
      }
    }
  }

  // Propagate workflow definition to frontend (for StatusBar rendering)
  if (ModelClass.workflow && enriched.type === 'form') {
    const wf = ModelClass.workflow
    enriched._workflow = {
      field: wf.field,
      states: wf.states,
    }
  }

  // Auto-generate filters from model schema for list/kanban views
  if ((enriched.type === 'list' || enriched.type === 'kanban') && schema) {
    const autoFilters: any[] = []

    for (const [fieldName, schemaDef] of Object.entries(schema) as [string, any][]) {
      // Skip system/internal fields
      if (['id', 'tenantId', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy'].includes(fieldName)) continue

      // Enum/selection fields → one filter per option
      if (schemaDef.type === 'enum' && (schemaDef.enum || schemaDef.selection)) {
        const options = schemaDef.selection
          ? schemaDef.selection.map((s: [string, string]) => ({ value: s[0], label: s[1] }))
          : schemaDef.enum
              .filter((v: unknown) => v != null)
              .map((v: string) => ({ value: v, label: enumValueToLabel(v) }))

        autoFilters.push({
          id: `_auto_${fieldName}`,
          name: enumValueToLabel(fieldName),
          type: 'selection',
          field: fieldName,
          options,
          domain: [], // placeholder — frontend builds domain from selected option
        })
      }

      // Boolean fields → toggle filter
      if (schemaDef.type === 'boolean') {
        autoFilters.push({
          id: `_auto_${fieldName}`,
          name: enumValueToLabel(fieldName),
          type: 'boolean',
          field: fieldName,
          domain: [[fieldName, '=', true]],
        })
      }
    }

    // View-defined filters take priority; auto-filters appended after
    if (autoFilters.length > 0) {
      enriched._autoFilters = autoFilters
    }
  }

  // Merge model-level viewDefaults into the view definition.
  // View-level values always win — model defaults fill gaps.
  if (ModelClass.viewDefaults) {
    const defaults = ModelClass.viewDefaults[enriched.type as keyof typeof ModelClass.viewDefaults]
    if (defaults && typeof defaults === 'object') {
      for (const [key, value] of Object.entries(defaults)) {
        if (enriched[key] === undefined) {
          enriched[key] = value
        }
      }
    }
  }

  return enriched
}
