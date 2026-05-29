import type { BaseModel } from '../model/BaseModel'
import type {
  AutoViewActivityConfig,
  AutoViewBoxConfig,
  AutoViewCalendarConfig,
  AutoViewChatConfig,
  AutoViewConfig,
  AutoViewDocConfig,
  AutoViewFunnelConfig,
  AutoViewGalleryConfig,
  AutoViewGanttConfig,
  AutoViewGraphConfig,
  AutoViewHeatmapConfig,
  AutoViewKanbanConfig,
  AutoViewMapConfig,
  AutoViewOrgChartConfig,
  AutoViewPivotConfig,
  AutoViewSearchConfig,
  AutoViewTimelineConfig,
  AutoViewTreeConfig,
  AutoViewTypeConfig,
} from '../model/base/types'

/**
 * Auto-generate list / form / kanban / search views from a model schema.
 *
 *   const views = generateAutoViews(InvoiceModel, { module: 'accounting' })
 *
 * Each view is returned in the same shape `views/index.ts` exports —
 * ready to be merged with hand-authored views and seeded by ModuleLoader.
 *
 * Heuristics (none of these are dogma — every model can override via
 * `autoView: { ... }` on the @Model decorator):
 *
 *   - The "primary" string field (name → title → label → first string)
 *     becomes the header in form/kanban and the leading column in list.
 *   - Fields of `password` type are hidden everywhere except the form
 *     (and even there as a write-only field).
 *   - `jsonb` / `text` fields are demoted to the form's "Details" tab.
 *   - `enum` / `boolean` / `relation` fields are surfaced as search
 *     filters automatically.
 *   - Money / decimal fields render right-aligned with the monetary
 *     widget; integers use the integer widget.
 *   - Timestamps (createdAt/updatedAt/etc.) collapse into a single
 *     "Audit" group at the bottom of the form.
 *
 * Customisation: pass an `autoView` config object on the model to swap
 * any of the above; hand-author a view with the same `id` to fully
 * override an auto-generated one.
 */

type AnyFieldDef = Record<string, any>

const DEFAULT_LIMIT = 50

const TIMESTAMP_FIELDS = new Set([
  'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'deletedBy',
])

const ALWAYS_HIDE = new Set(['tenantId', 'tenant_id'])

/** Universal blacklist applied on top of per-view excludeFields. */
function makeFieldExcluder(extras: string[] = []): (name: string) => boolean {
  const set = new Set([...ALWAYS_HIDE, ...extras])
  return (name) => set.has(name)
}

/** Humanise a snake/camelCase field name into a label: "totalAmount" → "Total Amount". */
function humanize(s: string): string {
  return s
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

/** Promote a snake_case table name to a UpperCamelCase class name fallback. */
function pascal(s: string): string {
  return s
    .split(/[_-]+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
}

/** Map BaseModel field types → view widget types. */
function viewTypeFor(schemaType: string): string {
  switch (schemaType) {
    case 'enum': return 'selection'
    case 'jsonb': return 'json'
    case 'relation':
    case 'uuid': return 'string'    // displayed as plain string unless a relation widget is desired
    default: return schemaType
  }
}

function isPrimaryNameField(name: string, def: AnyFieldDef): boolean {
  if (!def || def.type !== 'string') return false
  return ['name', 'title', 'label', 'displayName', 'fullName'].includes(name)
}

function pickHeaderField(schema: Record<string, AnyFieldDef>): string {
  for (const [name, def] of Object.entries(schema)) {
    if (isPrimaryNameField(name, def)) return name
  }
  for (const [name, def] of Object.entries(schema)) {
    if (def?.type === 'string' && name !== 'id') return name
  }
  return 'id'
}

function pickStateField(schema: Record<string, AnyFieldDef>): string | undefined {
  for (const name of ['state', 'status', 'stage']) {
    if (schema[name]?.type === 'enum') return name
  }
  for (const [name, def] of Object.entries(schema)) {
    if (def?.type === 'enum' && def?.enum?.length) return name
  }
  return undefined
}

function pickPartnerField(schema: Record<string, AnyFieldDef>): string | undefined {
  for (const name of ['partnerId', 'customerId', 'vendorId', 'contactId']) {
    if (schema[name]) return name
  }
  return undefined
}

function pickDateField(schema: Record<string, AnyFieldDef>): string | undefined {
  for (const name of ['date', 'invoiceDate', 'orderDate', 'createdAt']) {
    if (schema[name]) return name
  }
  for (const [name, def] of Object.entries(schema)) {
    if (def?.type === 'date' || def?.type === 'datetime') return name
  }
  return undefined
}

function buildFieldEntry(name: string, def: AnyFieldDef): AnyFieldDef {
  const out: AnyFieldDef = {
    type: viewTypeFor(def.type),
    string: humanize(name),
  }
  if (def.type === 'enum' && def.enum) out.enum = def.enum
  if (def.translate) out.translate = true
  if (def.required) out.required = true
  if (def.reference?.table) out.relation = def.reference.table
  if (def.type === 'decimal' || def.type === 'money') {
    out.widget = 'monetary'
    out.align = 'right'
  }
  if (def.type === 'integer' || def.type === 'bigint') out.align = 'right'
  if (name === 'state' || name === 'status') out.widget = 'badge'
  if (def.type === 'password') out.password = true
  return out
}

function isExpensiveField(def: AnyFieldDef): boolean {
  // Fields that shouldn't go in a list view by default
  return ['text', 'jsonb', 'json'].includes(def?.type) || !!def?.compute
}

// ─── List view ──────────────────────────────────────────────────────────

function generateListView(
  ModelClass: typeof BaseModel,
  model: string,
  table: string,
  cfg: AutoViewTypeConfig,
  globalExclude: string[],
): any {
  const schema = (ModelClass as any).schema as Record<string, AnyFieldDef>
  const excluded = makeFieldExcluder([...globalExclude, ...(cfg.excludeFields || [])])
  const stateField = pickStateField(schema)
  const dateField = pickDateField(schema)
  const explicitFields = cfg.fields

  const fields: Record<string, AnyFieldDef> = {}
  if (explicitFields && explicitFields.length > 0) {
    for (const name of explicitFields) {
      const def = schema[name]
      if (def) fields[name] = buildFieldEntry(name, def)
    }
  } else {
    // Default columns: name first, then status, then summary fields,
    // skipping heavy and timestamp fields.
    const header = pickHeaderField(schema)
    if (schema[header]) fields[header] = buildFieldEntry(header, schema[header])

    let count = Object.keys(fields).length
    for (const [name, def] of Object.entries(schema)) {
      if (count >= 10) break
      if (excluded(name)) continue
      if (name === header) continue
      if (name === 'id') continue
      if (TIMESTAMP_FIELDS.has(name)) continue
      if (def.password) continue
      if (isExpensiveField(def)) continue
      fields[name] = buildFieldEntry(name, def)
      count++
    }
    if (dateField && !fields[dateField] && schema[dateField]) {
      fields[dateField] = buildFieldEntry(dateField, schema[dateField])
    }
  }

  const idSuffix = cfg.idSuffix || 'list'
  const id = `${table}.${idSuffix}`
  return {
    id,
    name: cfg.name || `${model} List`,
    model,
    type: 'list',
    is_default: true,
    auto: true,
    definition: {
      id,
      name: cfg.name || `${model} List`,
      type: 'list',
      model,
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: dateField ? [`-${dateField}`] : undefined,
      limit: cfg.limit || DEFAULT_LIMIT,
      fields,
      filters: stateField ? generateStateFilters(schema[stateField]!, stateField) : undefined,
    },
  }
}

function generateStateFilters(def: AnyFieldDef, fieldName: string): any[] {
  const values: string[] = def?.enum || []
  return [
    { id: 'all', name: 'All', domain: [], default: true },
    ...values.map((v) => ({
      id: v,
      name: humanize(v),
      domain: [[fieldName, '=', v]],
    })),
  ]
}

// ─── Form view ──────────────────────────────────────────────────────────

function generateFormView(
  ModelClass: typeof BaseModel,
  model: string,
  table: string,
  cfg: AutoViewTypeConfig,
  globalExclude: string[],
): any {
  const schema = (ModelClass as any).schema as Record<string, AnyFieldDef>
  const excluded = makeFieldExcluder([...globalExclude, ...(cfg.excludeFields || [])])

  const fields: Record<string, AnyFieldDef> = {}
  const explicitFields = cfg.fields
  const includedNames = explicitFields
    ? explicitFields.filter((n) => schema[n])
    : Object.keys(schema).filter((n) => !excluded(n) && n !== 'id')

  for (const name of includedNames) {
    const def = schema[name]
    if (!def) continue
    fields[name] = buildFieldEntry(name, def)
  }

  // Group fields by category for tabs
  const headerFields: string[] = []
  const detailsFields: string[] = []
  const moneyFields: string[] = []
  const dateFields: string[] = []
  const auditFields: string[] = []
  const customFields: string[] = []

  const header = pickHeaderField(schema)
  const state = pickStateField(schema)

  // Headers go on top: name + state + primary partner
  if (fields[header]) headerFields.push(header)
  if (state && fields[state]) headerFields.push(state)
  const partner = pickPartnerField(schema)
  if (partner && fields[partner] && partner !== header) headerFields.push(partner)

  for (const name of includedNames) {
    if (headerFields.includes(name)) continue
    const def = schema[name]
    if (!def) continue
    if (TIMESTAMP_FIELDS.has(name)) {
      auditFields.push(name)
    } else if (['decimal', 'money', 'integer', 'bigint'].includes(def.type)) {
      moneyFields.push(name)
    } else if (['date', 'datetime', 'timestamp', 'timestamptz', 'time'].includes(def.type)) {
      dateFields.push(name)
    } else if (['jsonb', 'json', 'text'].includes(def.type)) {
      detailsFields.push(name)
    } else if (name.startsWith('custom') || name === 'tags' || name === 'metadata') {
      customFields.push(name)
    } else {
      detailsFields.push(name)
    }
  }

  const tabs: any[] = []
  if (detailsFields.length > 0) {
    tabs.push({
      name: 'Details',
      groups: [{ string: 'Information', columns: 2, fields: detailsFields }],
    })
  }
  if (moneyFields.length > 0) {
    tabs.push({
      name: 'Amounts',
      groups: [{ string: 'Monetary', columns: 2, fields: moneyFields }],
    })
  }
  if (dateFields.length > 0) {
    tabs.push({
      name: 'Dates',
      groups: [{ string: 'Schedule', columns: 2, fields: dateFields }],
    })
  }
  if (customFields.length > 0) {
    tabs.push({
      name: 'Custom',
      groups: [{ string: 'Tags & Metadata', columns: 1, fields: customFields }],
    })
  }
  if (auditFields.length > 0) {
    tabs.push({
      name: 'Audit',
      groups: [{ string: 'Audit Trail', columns: 2, fields: auditFields }],
    })
  }

  const idSuffix = cfg.idSuffix || 'form'
  const id = `${table}.${idSuffix}`
  return {
    id,
    name: cfg.name || `${model} Form`,
    model,
    type: 'form',
    is_default: true,
    auto: true,
    definition: {
      id,
      name: cfg.name || `${model} Form`,
      type: 'form',
      model,
      edit: true,
      fields,
      layout: {
        header: [{ columns: 2, fields: headerFields }],
        tabs,
      },
    },
  }
}

// ─── Kanban view ────────────────────────────────────────────────────────

function generateKanbanView(
  ModelClass: typeof BaseModel,
  model: string,
  table: string,
  cfg: AutoViewKanbanConfig,
  globalExclude: string[],
): any {
  const schema = (ModelClass as any).schema as Record<string, AnyFieldDef>
  const excluded = makeFieldExcluder([...globalExclude, ...(cfg.excludeFields || [])])

  const headerField = cfg.headerField || pickHeaderField(schema)
  const subtitleField = cfg.subtitleField || pickPartnerField(schema) || pickDateField(schema)
  const colorField = cfg.colorField || pickStateField(schema)
  const groupByField = cfg.groupBy || pickStateField(schema)

  const cardFields = (cfg.fields && cfg.fields.length > 0
    ? cfg.fields
    : [headerField, subtitleField, colorField].filter((x): x is string => !!x && !excluded(x))
  ).slice(0, 5)

  const fields: Record<string, AnyFieldDef> = {}
  for (const name of cardFields) {
    if (schema[name]) fields[name] = buildFieldEntry(name, schema[name])
  }

  const idSuffix = cfg.idSuffix || 'kanban'
  const id = `${table}.${idSuffix}`
  return {
    id,
    name: cfg.name || `${model} Kanban`,
    model,
    type: 'kanban',
    is_default: false,
    auto: true,
    definition: {
      id,
      name: cfg.name || `${model} Kanban`,
      type: 'kanban',
      model,
      groupBy: groupByField,
      limit: cfg.limit || 30,
      fields,
      card: {
        header: headerField,
        subtitle: subtitleField,
        colorField,
        bodyFields: cardFields.filter((f) => f !== headerField && f !== subtitleField),
      },
    },
  }
}

// ─── Search view ────────────────────────────────────────────────────────

function generateSearchView(
  ModelClass: typeof BaseModel,
  model: string,
  table: string,
  cfg: AutoViewSearchConfig,
  globalExclude: string[],
): any {
  const schema = (ModelClass as any).schema as Record<string, AnyFieldDef>
  const excluded = makeFieldExcluder([...globalExclude, ...(cfg.excludeFields || [])])

  const searchable = cfg.searchableFields || []
  if (searchable.length === 0) {
    for (const [name, def] of Object.entries(schema)) {
      if (excluded(name)) continue
      if (['string', 'text'].includes(def.type) && !def.password) searchable.push(name)
      if (searchable.length >= 5) break
    }
  }

  // Filter widgets: every enum/selection/boolean/relation/date field becomes a filter
  const filterFields: Record<string, AnyFieldDef> = {}
  for (const [name, def] of Object.entries(schema)) {
    if (excluded(name)) continue
    if (TIMESTAMP_FIELDS.has(name)) continue
    if (['enum', 'boolean', 'relation', 'uuid', 'date', 'datetime'].includes(def.type)) {
      filterFields[name] = buildFieldEntry(name, def)
    }
  }

  const idSuffix = cfg.idSuffix || 'search'
  const id = `${table}.${idSuffix}`
  return {
    id,
    name: cfg.name || `${model} Search`,
    model,
    type: 'search',
    is_default: true,
    auto: true,
    definition: {
      id,
      name: cfg.name || `${model} Search`,
      type: 'search',
      model,
      searchableFields: searchable,
      fields: filterFields,
    },
  }
}

// ─── Schema-based detection helpers ─────────────────────────────────────

function findField(schema: Record<string, AnyFieldDef>, candidates: string[], typeFilter?: (def: AnyFieldDef) => boolean): string | undefined {
  for (const name of candidates) {
    const def = schema[name]
    if (!def) continue
    if (typeFilter && !typeFilter(def)) continue
    return name
  }
  return undefined
}

function findFirstField(schema: Record<string, AnyFieldDef>, typeFilter: (def: AnyFieldDef) => boolean): string | undefined {
  for (const [name, def] of Object.entries(schema)) {
    if (typeFilter(def)) return name
  }
  return undefined
}

const isDateLike = (def: AnyFieldDef) => ['date', 'datetime', 'timestamp', 'timestamptz'].includes(def?.type)
const isNumeric = (def: AnyFieldDef) => ['integer', 'bigint', 'decimal', 'numeric', 'real', 'float', 'double', 'money'].includes(def?.type)
const isText = (def: AnyFieldDef) => ['text', 'string'].includes(def?.type)

function detectStartDate(schema: Record<string, AnyFieldDef>): string | undefined {
  return findField(schema, ['startDate','startAt','start','scheduledAt','scheduledFor','dueDate','orderDate','eventDate','invoiceDate','timestamp','date','createdAt'], isDateLike)
}

function detectEndDate(schema: Record<string, AnyFieldDef>, start?: string): string | undefined {
  const found = findField(schema, ['endDate','endAt','end','closedAt','completedAt','expectedDate','deliveryDate'], isDateLike)
  if (found && found !== start) return found
  return undefined
}

function detectImageField(schema: Record<string, AnyFieldDef>): string | undefined {
  return findField(schema, ['imageUrl','primaryPhotoUrl','coverUrl','photoUrl','avatarUrl','thumbnailUrl','logoUrl','iconUrl'])
}

function detectParentField(schema: Record<string, AnyFieldDef>, tableName: string): string | undefined {
  for (const [name, def] of Object.entries(schema)) {
    if (def?.reference?.table === tableName && /(parent|manager|reportsTo|reports_to)/i.test(name)) return name
  }
  // Common naming
  return findField(schema, ['parentId','managerId','reportsToId'])
}

function detectLatLngFields(schema: Record<string, AnyFieldDef>): { lat?: string; lng?: string } {
  const lat = findField(schema, ['coordLat','lat','latitude','geoLat'])
  const lng = findField(schema, ['coordLng','lng','longitude','geoLng','long'])
  return { lat, lng }
}

function detectActorField(schema: Record<string, AnyFieldDef>): string | undefined {
  return findField(schema, ['userId','actorId','createdBy','updatedBy','postedById','requestedById','assignedToUserId'])
}

function detectThreadField(schema: Record<string, AnyFieldDef>): string | undefined {
  return findField(schema, ['threadId','conversationId','channelId','roomId','parentRecordId'])
}

function detectMessageField(schema: Record<string, AnyFieldDef>): string | undefined {
  return findField(schema, ['message','body','text','content'])
}

// ─── Calendar view ──────────────────────────────────────────────────────

function generateCalendarView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewCalendarConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const startField = cfg.startField || detectStartDate(schema)
  if (!startField) return null                                      // no date — calendar not applicable
  const endField = cfg.endField || detectEndDate(schema, startField)
  const titleField = cfg.titleField || pickHeaderField(schema)
  const colorField = cfg.colorField || pickStateField(schema)
  const id = `${table}.${cfg.idSuffix || 'calendar'}`
  return {
    id, name: cfg.name || `${model} Calendar`, model, type: 'calendar', is_default: false, auto: true,
    definition: {
      id, name: cfg.name || `${model} Calendar`, type: 'calendar', model,
      startField, endField, titleField, colorField,
      defaultView: cfg.defaultView || 'month',
      fields: {
        [titleField]: { type: 'string' },
        [startField]: { type: 'datetime' },
        ...(endField ? { [endField]: { type: 'datetime' } } : {}),
        ...(colorField ? { [colorField]: { type: 'string', widget: 'badge' } } : {}),
      },
    },
  }
}

// ─── Timeline view ──────────────────────────────────────────────────────

function generateTimelineView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewTimelineConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const startField = cfg.startField || detectStartDate(schema)
  if (!startField) return null
  const endField = cfg.endField || detectEndDate(schema, startField)
  const titleField = pickHeaderField(schema)
  const groupField = cfg.groupField || pickStateField(schema) || pickPartnerField(schema)
  const id = `${table}.${cfg.idSuffix || 'timeline'}`
  return {
    id, name: cfg.name || `${model} Timeline`, model, type: 'timeline', is_default: false, auto: true,
    definition: {
      id, type: 'timeline', model,
      startField, endField: endField || startField,
      titleField, groupField, colorField: cfg.colorField || pickStateField(schema),
      fields: {
        [titleField]: { type: 'string' },
        [startField]: { type: 'datetime' },
        ...(endField ? { [endField]: { type: 'datetime' } } : {}),
        ...(groupField ? { [groupField]: { type: 'string' } } : {}),
      },
    },
  }
}

// ─── Gantt view ─────────────────────────────────────────────────────────

function generateGanttView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewGanttConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const startField = cfg.startField || detectStartDate(schema)
  const endField = cfg.endField || detectEndDate(schema, startField)
  if (!startField || !endField) return null                         // gantt needs both
  const titleField = pickHeaderField(schema)
  const parentField = cfg.parentField || detectParentField(schema, table)
  const progressField = cfg.progressField || findField(schema, ['progress','percentComplete','completion'], isNumeric)
  const id = `${table}.${cfg.idSuffix || 'gantt'}`
  return {
    id, name: cfg.name || `${model} Gantt`, model, type: 'gantt', is_default: false, auto: true,
    definition: {
      id, type: 'gantt', model,
      startField, endField, titleField,
      parentField, dependenciesField: cfg.dependenciesField, progressField,
      colorField: cfg.colorField || pickStateField(schema),
      fields: {
        [titleField]: { type: 'string' },
        [startField]: { type: 'datetime' },
        [endField]: { type: 'datetime' },
        ...(parentField ? { [parentField]: { type: 'string' } } : {}),
        ...(progressField ? { [progressField]: { type: 'integer' } } : {}),
      },
    },
  }
}

// ─── Gallery view ───────────────────────────────────────────────────────

function generateGalleryView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewGalleryConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const imageField = cfg.imageField || detectImageField(schema)
  if (!imageField) return null
  const titleField = pickHeaderField(schema)
  const subtitleField = cfg.subtitleField || pickPartnerField(schema) || pickDateField(schema)
  const id = `${table}.${cfg.idSuffix || 'gallery'}`
  return {
    id, name: cfg.name || `${model} Gallery`, model, type: 'gallery', is_default: false, auto: true,
    definition: {
      id, type: 'gallery', model,
      imageField, titleField, subtitleField,
      colorField: cfg.colorField || pickStateField(schema),
      fields: {
        [titleField]: { type: 'string' },
        [imageField]: { type: 'string' },
        ...(subtitleField ? { [subtitleField]: { type: 'string' } } : {}),
      },
    },
  }
}

// ─── Tree view ──────────────────────────────────────────────────────────

function generateTreeView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewTreeConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const parentField = cfg.parentField || detectParentField(schema, table)
  if (!parentField) return null
  const labelField = cfg.labelField || pickHeaderField(schema)
  const id = `${table}.${cfg.idSuffix || 'tree'}`
  return {
    id, name: cfg.name || `${model} Tree`, model, type: 'tree', is_default: false, auto: true,
    definition: {
      id, type: 'tree', model,
      parentField, labelField,
      fields: { [labelField]: { type: 'string' }, [parentField]: { type: 'string' } },
    },
  }
}

// ─── Org chart view ─────────────────────────────────────────────────────

function generateOrgChartView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewOrgChartConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const managerField = cfg.managerField || detectParentField(schema, table)
  if (!managerField) return null
  const labelField = pickHeaderField(schema)
  const id = `${table}.${cfg.idSuffix || 'org_chart'}`
  return {
    id, name: cfg.name || `${model} Org Chart`, model, type: 'org_chart', is_default: false, auto: true,
    definition: {
      id, type: 'org_chart', model,
      managerField, labelField,
      avatarField: cfg.avatarField || detectImageField(schema),
      subtitleField: cfg.subtitleField || findField(schema, ['jobTitle','title','role','department']),
      fields: { [labelField]: { type: 'string' }, [managerField]: { type: 'string' } },
    },
  }
}

// ─── Mindmap view (radial tree) ─────────────────────────────────────────

function generateMindmapView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewTreeConfig): any | null {
  const tree = generateTreeView(M, model, table, cfg)
  if (!tree) return null
  return {
    ...tree,
    id: `${table}.${cfg.idSuffix || 'mindmap'}`,
    name: cfg.name || `${model} Mindmap`,
    type: 'mindmap',
    definition: { ...tree.definition, id: `${table}.mindmap`, type: 'mindmap' },
  }
}

// ─── Map view ───────────────────────────────────────────────────────────

function generateMapView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewMapConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const detected = detectLatLngFields(schema)
  const latField = cfg.latField || detected.lat
  const lngField = cfg.lngField || detected.lng
  if (!latField || !lngField) return null
  const titleField = cfg.titleField || pickHeaderField(schema)
  const id = `${table}.${cfg.idSuffix || 'map'}`
  return {
    id, name: cfg.name || `${model} Map`, model, type: 'map', is_default: false, auto: true,
    definition: {
      id, type: 'map', model,
      latField, lngField, titleField,
      colorField: cfg.colorField || pickStateField(schema),
      fields: {
        [titleField]: { type: 'string' },
        [latField]: { type: 'decimal' },
        [lngField]: { type: 'decimal' },
      },
    },
  }
}

// ─── Activity / stream view ─────────────────────────────────────────────

function generateActivityView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewActivityConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const timeField = cfg.timeField || detectStartDate(schema) || 'createdAt'
  if (!schema[timeField]) return null
  const actorField = cfg.actorField || detectActorField(schema)
  const id = `${table}.${cfg.idSuffix || 'activity'}`
  return {
    id, name: cfg.name || `${model} Activity`, model, type: 'activity', is_default: false, auto: true,
    definition: {
      id, type: 'activity', model,
      timeField, actorField,
      actionField: cfg.actionField || findField(schema, ['action','eventType','event','operation','status']),
      titleField: pickHeaderField(schema),
      fields: {
        [timeField]: { type: 'datetime' },
        ...(actorField ? { [actorField]: { type: 'string' } } : {}),
      },
    },
  }
}

// ─── Chat / thread view ─────────────────────────────────────────────────

function generateChatView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewChatConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const senderField = cfg.senderField || detectActorField(schema)
  const bodyField = cfg.bodyField || detectMessageField(schema)
  const timeField = cfg.timeField || detectStartDate(schema) || 'createdAt'
  if (!senderField || !bodyField || !schema[timeField]) return null
  const id = `${table}.${cfg.idSuffix || 'chat'}`
  return {
    id, name: cfg.name || `${model} Chat`, model, type: 'chat', is_default: false, auto: true,
    definition: {
      id, type: 'chat', model,
      senderField, bodyField, timeField,
      threadField: cfg.threadField || detectThreadField(schema),
      fields: {
        [senderField]: { type: 'string' },
        [bodyField]: { type: 'text' },
        [timeField]: { type: 'datetime' },
      },
    },
  }
}

// ─── Doc / page view ────────────────────────────────────────────────────

function generateDocView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewDocConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const bodyField = cfg.bodyField || findField(schema, ['body','content','description','html','markdown','richText'], (d) => ['text','jsonb'].includes(d?.type))
  if (!bodyField) return null
  const titleField = cfg.titleField || pickHeaderField(schema)
  const id = `${table}.${cfg.idSuffix || 'doc'}`
  return {
    id, name: cfg.name || `${model} Document`, model, type: 'doc', is_default: false, auto: true,
    definition: {
      id, type: 'doc', model,
      titleField, bodyField,
      fields: { [titleField]: { type: 'string' }, [bodyField]: { type: 'text' } },
    },
  }
}

// ─── Pivot view ─────────────────────────────────────────────────────────

function generatePivotView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewPivotConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const measures = cfg.measures && cfg.measures.length > 0
    ? cfg.measures
    : Object.entries(schema)
        .filter(([n, d]) => isNumeric(d) && !TIMESTAMP_FIELDS.has(n) && n !== 'id')
        .slice(0, 3)
        .map(([n]) => ({ field: n, agg: 'sum' as const }))
  if (measures.length === 0) return null
  const rows = cfg.rows || [pickStateField(schema), pickPartnerField(schema)].filter(Boolean) as string[]
  const cols = cfg.columns || [pickDateField(schema)].filter(Boolean) as string[]
  const id = `${table}.${cfg.idSuffix || 'pivot'}`
  return {
    id, name: cfg.name || `${model} Pivot`, model, type: 'pivot', is_default: false, auto: true,
    definition: {
      id, type: 'pivot', model,
      rows, columns: cols, measures,
      fields: {
        ...Object.fromEntries(rows.map((r) => [r, { type: 'string' }])),
        ...Object.fromEntries(cols.map((c) => [c, { type: 'string' }])),
        ...Object.fromEntries(measures.map((m) => [m.field, { type: 'decimal' }])),
      },
    },
  }
}

// ─── Graph view ─────────────────────────────────────────────────────────

function generateGraphView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewGraphConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const yFields = cfg.yFields || Object.entries(schema)
    .filter(([n, d]) => isNumeric(d) && !TIMESTAMP_FIELDS.has(n) && n !== 'id')
    .slice(0, 3).map(([n]) => n)
  if (yFields.length === 0) return null
  const xField = cfg.xField || pickDateField(schema) || pickStateField(schema)
  if (!xField) return null
  const id = `${table}.${cfg.idSuffix || 'graph'}`
  return {
    id, name: cfg.name || `${model} Chart`, model, type: 'graph', is_default: false, auto: true,
    definition: {
      id, type: 'graph', model,
      chartType: cfg.chartType || 'bar',
      xField, yFields, seriesField: cfg.seriesField,
      fields: {
        [xField]: { type: 'string' },
        ...Object.fromEntries(yFields.map((y) => [y, { type: 'decimal' }])),
      },
    },
  }
}

// ─── Heatmap view ───────────────────────────────────────────────────────

function generateHeatmapView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewHeatmapConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const dateField = cfg.dateField || detectStartDate(schema)
  if (!dateField) return null
  const id = `${table}.${cfg.idSuffix || 'heatmap'}`
  return {
    id, name: cfg.name || `${model} Heatmap`, model, type: 'heatmap', is_default: false, auto: true,
    definition: {
      id, type: 'heatmap', model,
      dateField,
      valueField: cfg.valueField || findFirstField(schema, isNumeric),
      fields: { [dateField]: { type: 'datetime' } },
    },
  }
}

// ─── Box / Card view ────────────────────────────────────────────────────

function generateBoxView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewBoxConfig): any {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const headerField = cfg.headerField || pickHeaderField(schema)
  const descriptionField = cfg.descriptionField || findField(schema, ['description','summary','subtitle','body'], isText)
  const coverField = cfg.coverField || detectImageField(schema)
  const id = `${table}.${cfg.idSuffix || 'box'}`
  return {
    id, name: cfg.name || `${model} Box`, model, type: 'box', is_default: false, auto: true,
    definition: {
      id, type: 'box', model, headerField, descriptionField, coverField,
      fields: {
        [headerField]: { type: 'string' },
        ...(descriptionField ? { [descriptionField]: { type: 'string' } } : {}),
        ...(coverField ? { [coverField]: { type: 'string' } } : {}),
      },
    },
  }
}

// ─── Funnel view ────────────────────────────────────────────────────────

function generateFunnelView(M: typeof BaseModel, model: string, table: string, cfg: AutoViewFunnelConfig): any | null {
  const schema = (M as any).schema as Record<string, AnyFieldDef>
  const stageField = cfg.stageField || pickStateField(schema)
  if (!stageField) return null
  const id = `${table}.${cfg.idSuffix || 'funnel'}`
  return {
    id, name: cfg.name || `${model} Funnel`, model, type: 'funnel', is_default: false, auto: true,
    definition: {
      id, type: 'funnel', model,
      stageField,
      valueField: cfg.valueField || findFirstField(schema, isNumeric),
      fields: { [stageField]: { type: 'string' } },
    },
  }
}

// ─── Main entry ─────────────────────────────────────────────────────────

function resolveTypeCfg(
  value: boolean | AutoViewTypeConfig | undefined,
  defaultEnabled: boolean,
): AutoViewTypeConfig | null {
  if (value === false) return null
  if (value === true || value === undefined) return defaultEnabled ? {} : null
  return value
}

/**
 * Generate auto-views for a model. Returns an empty array when
 * `options.autoView` is unset or `false`.
 *
 * The "core four" (list / form / kanban / search) are generated by
 * default. Every other view type is **opt-in OR auto-discovered**:
 *
 *   - When `autoView: true`, every type whose schema-detection passes
 *     is emitted (a model with a datetime gets a calendar, one with
 *     lat/lng gets a map, one with parentId gets a tree, etc.).
 *   - When `autoView: { all: true }`, same as above (explicit opt-in).
 *   - When `autoView: { calendar: true, map: false }`, only the listed
 *     types are evaluated — and `false` always wins.
 */
export function generateAutoViews(
  ModelClass: typeof BaseModel,
  context: { module?: string } = {},
): any[] {
  const options = (ModelClass as any).options || {}
  const autoView = options.autoView
  if (!autoView) return []

  const cfg: AutoViewConfig = autoView === true ? { all: true } : autoView
  const table = ModelClass.getTableName()
  const className = (ModelClass as any).name || pascal(table)
  const module = cfg.module || context.module
  const globalExclude = cfg.excludeFields || []
  const discoverByDefault = !!cfg.all || autoView === true

  const out: any[] = []
  const tryPush = (v: any | null) => { if (v) out.push(withModule(v, module)) }

  // ── Core four (always-on unless explicitly disabled) ────────────
  const list = resolveTypeCfg(cfg.list, true)
  if (list) tryPush(generateListView(ModelClass, className, table, list, globalExclude))

  const form = resolveTypeCfg(cfg.form, true)
  if (form) tryPush(generateFormView(ModelClass, className, table, form, globalExclude))

  const kanban = resolveTypeCfg(cfg.kanban as AutoViewKanbanConfig, true)
  if (kanban) tryPush(generateKanbanView(ModelClass, className, table, kanban as AutoViewKanbanConfig, globalExclude))

  const search = resolveTypeCfg(cfg.search as AutoViewSearchConfig, true)
  if (search) tryPush(generateSearchView(ModelClass, className, table, search as AutoViewSearchConfig, globalExclude))

  // ── Schema-driven discoverable types ────────────────────────────
  const calendar = resolveTypeCfg(cfg.calendar as AutoViewCalendarConfig, discoverByDefault)
  if (calendar) tryPush(generateCalendarView(ModelClass, className, table, calendar as AutoViewCalendarConfig))

  const timeline = resolveTypeCfg(cfg.timeline as AutoViewTimelineConfig, discoverByDefault)
  if (timeline) tryPush(generateTimelineView(ModelClass, className, table, timeline as AutoViewTimelineConfig))

  const gantt = resolveTypeCfg(cfg.gantt as AutoViewGanttConfig, discoverByDefault)
  if (gantt) tryPush(generateGanttView(ModelClass, className, table, gantt as AutoViewGanttConfig))

  const heatmap = resolveTypeCfg(cfg.heatmap as AutoViewHeatmapConfig, discoverByDefault)
  if (heatmap) tryPush(generateHeatmapView(ModelClass, className, table, heatmap as AutoViewHeatmapConfig))

  const gallery = resolveTypeCfg(cfg.gallery as AutoViewGalleryConfig, discoverByDefault)
  if (gallery) tryPush(generateGalleryView(ModelClass, className, table, gallery as AutoViewGalleryConfig))

  const box = resolveTypeCfg(cfg.box as AutoViewBoxConfig, discoverByDefault)
  if (box) tryPush(generateBoxView(ModelClass, className, table, box as AutoViewBoxConfig))

  const map = resolveTypeCfg(cfg.map as AutoViewMapConfig, discoverByDefault)
  if (map) tryPush(generateMapView(ModelClass, className, table, map as AutoViewMapConfig))

  const tree = resolveTypeCfg(cfg.tree as AutoViewTreeConfig, discoverByDefault)
  if (tree) tryPush(generateTreeView(ModelClass, className, table, tree as AutoViewTreeConfig))

  const orgChart = resolveTypeCfg(cfg.org_chart as AutoViewOrgChartConfig, discoverByDefault)
  if (orgChart) tryPush(generateOrgChartView(ModelClass, className, table, orgChart as AutoViewOrgChartConfig))

  const mindmap = resolveTypeCfg(cfg.mindmap as AutoViewTreeConfig, discoverByDefault)
  if (mindmap) tryPush(generateMindmapView(ModelClass, className, table, mindmap as AutoViewTreeConfig))

  const activity = resolveTypeCfg(cfg.activity as AutoViewActivityConfig, discoverByDefault)
  if (activity) tryPush(generateActivityView(ModelClass, className, table, activity as AutoViewActivityConfig))

  const chat = resolveTypeCfg(cfg.chat as AutoViewChatConfig, discoverByDefault)
  if (chat) tryPush(generateChatView(ModelClass, className, table, chat as AutoViewChatConfig))

  const pivot = resolveTypeCfg(cfg.pivot as AutoViewPivotConfig, discoverByDefault)
  if (pivot) tryPush(generatePivotView(ModelClass, className, table, pivot as AutoViewPivotConfig))

  const graph = resolveTypeCfg(cfg.graph as AutoViewGraphConfig, discoverByDefault)
  if (graph) tryPush(generateGraphView(ModelClass, className, table, graph as AutoViewGraphConfig))

  const funnel = resolveTypeCfg(cfg.funnel as AutoViewFunnelConfig, discoverByDefault)
  if (funnel) tryPush(generateFunnelView(ModelClass, className, table, funnel as AutoViewFunnelConfig))

  const doc = resolveTypeCfg(cfg.doc as AutoViewDocConfig, discoverByDefault)
  if (doc) tryPush(generateDocView(ModelClass, className, table, doc as AutoViewDocConfig))

  return out
}

function withModule(view: any, module: string | undefined): any {
  if (module) view.module = module
  return view
}
