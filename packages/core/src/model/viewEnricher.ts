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
export function enumValueToLabel(value: string): string {
  // Check full value first (e.g. 'llc' → 'LLC')
  if (ABBREVIATIONS[value.toLowerCase()]) return ABBREVIATIONS[value.toLowerCase()]!

  return value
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
    return schemaDef.enum.map((value: string) => [value, enumValueToLabel(value)] as [string, string])
  }

  return null
}

/**
 * Resolve a view definition model name (PascalCase like "Company" or "CrmLead")
 * to a registered model class.
 */
function resolveModelClass(modelName: string): any | undefined {
  const models = ModelRegistry.getAllModels()

  // Try by class name (e.g. "Company", "CrmLead")
  for (const [, modelClass] of models) {
    if (modelClass.name === modelName || modelClass.name?.toLowerCase() === modelName.toLowerCase()) {
      return modelClass
    }
  }

  // Try table name approaches (e.g. "companies", "crm_leads")
  const lower = modelName.toLowerCase()
  return models.get(lower) || models.get(lower + 's') || undefined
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
  const enriched = JSON.parse(JSON.stringify(definition))

  for (const [fieldName, fieldDef] of Object.entries(enriched.fields) as [string, any][]) {
    // Find the corresponding schema field
    const schemaDef = schema[fieldName]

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

  return enriched
}
