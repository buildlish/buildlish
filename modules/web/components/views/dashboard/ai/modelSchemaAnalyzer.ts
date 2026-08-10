/**
 * modelSchemaAnalyzer — turns a model's schema into a structured
 * recommendation of what's worth visualising.
 *
 * Output is consumed by the AI dashboard builder and the insights
 * generator. It's deliberately rule-based and synchronous so it runs
 * instantly in the browser the moment the schema arrives — no LLM call
 * sits in the user's critical path. An LLM step can be layered on top
 * later to refine the picks and add narrative.
 */

export interface FieldInfo {
  type: string
  string: string
  required?: boolean
  unique?: boolean
  primary?: boolean
  relation?: string
  reference?: { table: string; field?: string }
  enum?: string[]
  selection?: Array<[string, string]>
  length?: number
  computed?: boolean
  ai?: {
    description?: string
    role?: 'identifier' | 'name' | 'description' | 'status' | 'amount' | 'date' | 'category' | 'reference' | 'metric'
    hidden?: boolean
  }
}

export interface SchemaResponse {
  model: string
  ai?: { description?: string; nameField?: string }
  nameField?: string
  fields: Record<string, FieldInfo>
}

export interface MeasureRec {
  field: string
  fn: 'count' | 'sum' | 'avg' | 'min' | 'max'
  label: string
  format: 'number' | 'currency' | 'percent' | 'integer'
  reason: string                    // why the analyzer picked this — surfaced in tooltips
  priority: number                  // higher → recommended first
}

export interface GroupByRec {
  field: string
  label: string
  kind: 'enum' | 'selection' | 'relation' | 'date' | 'boolean'
  cardinality: 'low' | 'medium' | 'high'
  /** Suggested chart type when this is the X axis. */
  chartHint: 'pie' | 'donut' | 'bar' | 'horizontal_bar' | 'line' | 'area'
  reason: string
  priority: number
}

export interface DateFieldRec {
  field: string
  label: string
  priority: number
}

export interface FilterRec {
  field: string
  type: 'daterange' | 'selection' | 'many2one' | 'boolean'
  label: string
  options?: Array<{ value: string; label: string }>
  priority: number
}

export interface SchemaAnalysis {
  model: string
  nameField: string
  description?: string
  measures: MeasureRec[]
  groupBys: GroupByRec[]
  dateFields: DateFieldRec[]
  filters: FilterRec[]
  relations: Array<{ field: string; target: string; label: string }>
  /** Best-guess "primary status" field — the one we pick by default
   *  when grouping. Surfaced in insights as "Top status: X". */
  primaryStatusField?: string
  /** Best-guess "amount" field — the one we sum by default. */
  primaryAmountField?: string
  /** Best-guess "date" field — the one we trend by default. */
  primaryDateField?: string
}

// ── Type categories ───────────────────────────────────────────────

const NUMERIC_TYPES = new Set(['integer', 'bigint', 'smallint', 'decimal', 'numeric', 'real', 'float', 'double', 'serial', 'bigserial', 'money', 'number'])
const DATE_TYPES = new Set(['date', 'datetime', 'timestamp', 'timestamptz'])
const TEXT_TYPES = new Set(['string', 'text', 'varchar', 'char', 'email', 'url', 'phone', 'slug'])

// Names that strongly suggest a money field. Used as a tiebreaker — the
// `money` SQL type already maps directly, this catches `total`,
// `amount`, `price`, `subtotal`, etc. on plain `decimal` columns.
const MONEY_NAME_HINTS = ['amount', 'price', 'total', 'subtotal', 'cost', 'revenue', 'balance', 'fee', 'tax', 'value']

// Names that suggest a primary identifier worth counting distinct on.
const COUNTABLE_NAME_HINTS = ['email', 'phone', 'customer', 'user', 'company', 'partner']

// Names that suggest a "status" field even when the type isn't enum.
const STATUS_NAME_HINTS = ['status', 'state', 'stage', 'phase']

// System fields we never want in a dashboard.
const SYSTEM_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId', 'password', 'token',
])

function looksLikeMoney(name: string, info: FieldInfo): boolean {
  if (info.type === 'money') return true
  if (!NUMERIC_TYPES.has(info.type)) return false
  const lower = name.toLowerCase()
  return MONEY_NAME_HINTS.some(hint => lower.includes(hint))
}

function looksLikeStatus(name: string, info: FieldInfo): boolean {
  if (info.enum || info.selection) {
    const lower = name.toLowerCase()
    return STATUS_NAME_HINTS.some(hint => lower.includes(hint)) || true
  }
  return false
}

// ── Analysis ──────────────────────────────────────────────────────

export function analyzeSchema(schema: SchemaResponse): SchemaAnalysis {
  const measures: MeasureRec[] = []
  const groupBys: GroupByRec[] = []
  const dateFields: DateFieldRec[] = []
  const filters: FilterRec[] = []
  const relations: Array<{ field: string; target: string; label: string }> = []

  // Every model gets a "Total count" measure — it's the universal
  // sanity check and the first KPI on every fresh dashboard.
  measures.push({
    field: 'id', fn: 'count', label: 'Total records',
    format: 'integer', priority: 100,
    reason: 'Universal count — always useful',
  })

  let primaryStatusField: string | undefined
  let primaryAmountField: string | undefined
  let primaryDateField: string | undefined

  for (const [name, info] of Object.entries(schema.fields)) {
    if (SYSTEM_FIELDS.has(name)) continue
    if (info.ai?.hidden) continue
    if (info.computed) continue          // computed fields can't be aggregated server-side
    if (info.type === 'password') continue

    // ── Money / numeric measures ─────────────────────────────────
    if (looksLikeMoney(name, info)) {
      measures.push({
        field: name, fn: 'sum',
        label: `Total ${info.string.toLowerCase()}`,
        format: 'currency', priority: 90,
        reason: `${info.string} looks like a monetary amount — sum is the natural aggregation`,
      })
      measures.push({
        field: name, fn: 'avg',
        label: `Average ${info.string.toLowerCase()}`,
        format: 'currency', priority: 60,
        reason: 'Companion measure for the sum',
      })
      if (!primaryAmountField) primaryAmountField = name
    } else if (NUMERIC_TYPES.has(info.type)) {
      measures.push({
        field: name, fn: 'sum',
        label: `Total ${info.string.toLowerCase()}`,
        format: 'number', priority: 50,
        reason: 'Numeric column',
      })
    }

    // ── Group-by dimensions (status, category, etc.) ─────────────
    if (info.enum && info.enum.length > 0) {
      const card: GroupByRec['cardinality'] = info.enum.length <= 4 ? 'low' : info.enum.length <= 10 ? 'medium' : 'high'
      const isStatus = looksLikeStatus(name, info)
      groupBys.push({
        field: name, label: info.string, kind: 'enum',
        cardinality: card,
        chartHint: card === 'low' ? 'donut' : 'horizontal_bar',
        reason: isStatus ? 'Status-like enum — natural pipeline grouping' : 'Enum column',
        priority: isStatus ? 95 : 70,
      })
      filters.push({
        field: name, type: 'selection', label: info.string,
        options: info.enum.map(v => ({ value: v, label: v })),
        priority: isStatus ? 95 : 70,
      })
      if (isStatus && !primaryStatusField) primaryStatusField = name
    } else if (info.selection && info.selection.length > 0) {
      groupBys.push({
        field: name, label: info.string, kind: 'selection',
        cardinality: info.selection.length <= 4 ? 'low' : info.selection.length <= 10 ? 'medium' : 'high',
        chartHint: info.selection.length <= 4 ? 'donut' : 'horizontal_bar',
        reason: 'Selection field',
        priority: 70,
      })
      filters.push({
        field: name, type: 'selection', label: info.string,
        options: info.selection.map(([v, l]) => ({ value: v, label: l })),
        priority: 70,
      })
    } else if (info.type === 'many2one' || info.type === 'relation' || info.reference?.table) {
      const target = info.reference?.table || info.relation || 'unknown'
      relations.push({ field: name, target, label: info.string })
      groupBys.push({
        field: name, label: info.string, kind: 'relation',
        cardinality: 'high',
        chartHint: 'horizontal_bar',
        reason: `Many-to-one → ${target}`,
        priority: 60,
      })
      filters.push({
        field: name, type: 'many2one', label: info.string,
        priority: 60,
      })
    } else if (info.type === 'boolean') {
      groupBys.push({
        field: name, label: info.string, kind: 'boolean',
        cardinality: 'low',
        chartHint: 'pie',
        reason: 'Boolean — natural two-slice pie',
        priority: 40,
      })
      filters.push({
        field: name, type: 'boolean', label: info.string,
        priority: 40,
      })
    }

    // ── Date fields ──────────────────────────────────────────────
    if (DATE_TYPES.has(info.type)) {
      const lower = name.toLowerCase()
      const isCreatedAt = lower === 'createdat' || lower === 'created_at' || lower === 'date'
      const priority = isCreatedAt ? 100 : 70
      dateFields.push({ field: name, label: info.string, priority })
      groupBys.push({
        field: name, label: info.string, kind: 'date',
        cardinality: 'high',
        chartHint: 'line',
        reason: 'Date — trend over time',
        priority,
      })
      filters.push({
        field: name, type: 'daterange', label: info.string,
        priority,
      })
      if (!primaryDateField || priority > 70) primaryDateField = name
    }

    // ── Distinct count on identifying fields ─────────────────────
    if (TEXT_TYPES.has(info.type) && COUNTABLE_NAME_HINTS.some(h => name.toLowerCase().includes(h))) {
      measures.push({
        field: name, fn: 'count',
        label: `Distinct ${info.string.toLowerCase()}`,
        format: 'integer', priority: 55,
        reason: `Identifying field — count of distinct ${info.string.toLowerCase()}`,
      })
    }
  }

  // Sort everything by priority desc, then alphabetically for stability.
  measures.sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label))
  groupBys.sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label))
  dateFields.sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label))
  filters.sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label))

  return {
    model: schema.model,
    nameField: schema.nameField || 'name',
    description: schema.ai?.description,
    measures, groupBys, dateFields, filters, relations,
    primaryStatusField, primaryAmountField, primaryDateField,
  }
}

// Best-guess display label given the field name. Used as a fallback
// when the field has no `string` and we need to render something
// human-readable.
export function humanize(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, c => c.toUpperCase())
}

/** Hint for `useDashboardFilters` — turns a string field into a
 *  reasonable daterange/selection/boolean shape, falling back to
 *  daterange when the type isn't recognised. */
export function defaultFiltersFromAnalysis(a: SchemaAnalysis, max = 4): FilterRec[] {
  // Date filter always shown first when available.
  const dateF = a.filters.find(f => f.type === 'daterange')
  const rest = a.filters.filter(f => f !== dateF).slice(0, max - (dateF ? 1 : 0))
  return dateF ? [dateF, ...rest] : rest
}
