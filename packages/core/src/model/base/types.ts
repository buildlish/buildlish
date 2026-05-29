import { z } from 'zod'
import type { Domain } from '../../domain/types'

// All supported field types
export type FieldType =
  // Text types
  | 'string'        // VARCHAR(255)
  | 'text'          // TEXT
  | 'char'          // CHAR(n)
  | 'varchar'       // VARCHAR(n)

  // Numeric types
  | 'integer'       // INTEGER
  | 'bigint'        // BIGINT
  | 'smallint'      // SMALLINT
  | 'decimal'       // DECIMAL(precision, scale)
  | 'numeric'       // NUMERIC(precision, scale)
  | 'real'          // REAL
  | 'float'         // FLOAT
  | 'double'        // DOUBLE PRECISION
  | 'serial'        // SERIAL
  | 'bigserial'     // BIGSERIAL

  // Boolean
  | 'boolean'       // BOOLEAN

  // Date/Time types
  | 'date'          // DATE
  | 'time'          // TIME
  | 'timestamp'     // TIMESTAMP
  | 'timestamptz'   // TIMESTAMPTZ
  | 'interval'      // INTERVAL

  // JSON types
  | 'json'          // JSON
  | 'jsonb'         // JSONB

  // UUID
  | 'uuid'          // UUID

  // Binary
  | 'bytea'         // BYTEA
  | 'blob'          // BYTEA alias

  // Special types
  | 'array'         // ARRAY
  | 'enum'          // Custom ENUM
  | 'point'         // POINT
  | 'line'          // LINE
  | 'polygon'       // POLYGON
  | 'inet'          // INET
  | 'cidr'          // CIDR
  | 'macaddr'       // MACADDR
  | 'money'         // MONEY
  | 'xml'           // XML

  // Alias types
  | 'number'        // INTEGER alias
  | 'datetime'      // TIMESTAMPTZ alias

  // Custom types
  | 'email'         // VARCHAR(255) with validation
  | 'url'           // TEXT with validation
  | 'phone'         // VARCHAR(50) with validation
  | 'password'      // VARCHAR(255) - hashed
  | 'slug'          // VARCHAR(255) - URL safe
  | 'color'         // VARCHAR(7) - hex color
  | 'relation'      // Foreign key reference

/**
 * AI metadata for a field — makes the field self-describing for AI agents.
 * When an AI reads a model schema, these descriptions help it understand
 * what each field means in business context, not just its data type.
 */
export interface FieldAI {
  /** Human-readable description of what this field represents */
  description?: string
  /** Label shown in context panels (e.g., "Customer" instead of "companyId") */
  contextLabel?: string
  /** Examples of valid values — helps AI generate correct data.
   *  Mixed primitive types accepted so numeric / boolean fields can
   *  carry typed examples (e.g. probability: [10, 50, 100]). */
  examples?: Array<string | number | boolean>
  /** Whether this field should be hidden from AI agents */
  hidden?: boolean
  /** Semantic role: helps AI understand the field's purpose */
  role?: 'identifier' | 'name' | 'description' | 'status' | 'amount' | 'date' | 'category' | 'reference' | 'metric'

  // ── Rich SkillContext layer ──
  // Populated by model authors to drive the SkillContextResolver and
  // the MCP `model_context` / `field_context` tools. All optional —
  // older models with only `description` still work.

  /** Free-text semantics for fields whose meaning isn't obvious from
   *  the name (e.g. "stored in cents, not dollars"). */
  valueSemantics?: string

  /** Who typically sets this field. Surfaces to the LLM as a hint
   *  about appropriate write authority. */
  ownerRole?: string

  /** Downstream effects an agent should consider before writing —
   *  e.g. status='paid' triggers an email + revenue recognition. */
  triggers?: string[]

  /** Safety signal. `none` = informational, `caution` = side effects,
   *  `danger` = irreversible or financially material. Agents should
   *  request approval (or refuse) on `danger` writes. */
  danger?: 'none' | 'caution' | 'danger'

  /** True for derived/computed fields. Tells the agent "don't write
   *  this directly, change the inputs instead". */
  computed?: boolean
}

export interface FieldDefinition {
  type: FieldType
  required?: boolean
  unique?: boolean
  primary?: boolean
  default?: any
  index?: boolean
  length?: number
  precision?: number
  scale?: number
  reference?: {
    table: string
    field?: string
    onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION'
    onUpdate?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION'
  }
  enum?: string[]
  enumName?: string
  selection?: [string, string][]
  array?: boolean
  arrayType?: string
  check?: string
  validation?: z.ZodSchema
  compute?: string
  depends?: string[]
  virtual?: boolean
  translate?: boolean
  readGroups?: string[]
  writeGroups?: string[]
  /** Domain expression to filter related records (for many2one/many2many fields) */
  domain?: Domain
  /** AI metadata — semantic description, examples, and visibility for AI agents */
  ai?: FieldAI
}

export interface ModelSchema {
  [key: string]: FieldDefinition
}

export interface ModelMixin {
  schema: ModelSchema
  hooks?: {
    beforeCreate?: (data: any) => Promise<any>
    afterCreate?: (record: any, data: any) => Promise<void>
    beforeUpdate?: (id: string, data: any, existing: any) => Promise<any>
    afterUpdate?: (record: any, oldRecord: any, data: any) => Promise<void>
    beforeDelete?: (id: string, existing: any) => Promise<void>
    afterDelete?: (id: string, existing: any) => Promise<void>
  }
}

/**
 * AI metadata for a model — makes the model self-describing for AI agents.
 * This is what transforms a "system of record" into a "system of context".
 */
export interface ModelAI {
  /** Human-readable description of what this model represents in business terms */
  description?: string
  /** Which module owns this model */
  module?: string
  /** Whether this model should be hidden from AI agents (internal/system tables) */
  hidden?: boolean
  /** CRUD operations that require human approval before AI can execute */
  approvalRequired?: Array<'create' | 'update' | 'delete'>
  /** Per-field AI metadata overrides (alternative to inline ai on FieldDefinition) */
  fields?: Record<string, FieldAI>
  /** The field that best represents this record as a display name */
  nameField?: string
  /** Fields to include when summarizing a record for AI context */
  summaryFields?: string[]
  /** Natural-language prompts specific to this model */
  prompts?: Array<{
    name: string
    description: string
    template: string
  }>
  /** Dynamic context declarations — what context this model can provide to other models */
  contextProviders?: Array<{
    provides: string
    sections: Array<{
      key: string
      label: string
      domain: any[]
      summary?: { count?: boolean; fields?: string[] }
      limit?: number
      priority?: number
      icon?: string
    }>
  }>
}

export interface ModelOptions {
  tableName?: string
  schema?: string
  timestamps?: boolean
  softDelete?: boolean
  multiTenant?: boolean
  audit?: boolean
  acl?: boolean
  cache?: boolean
  paranoid?: boolean
  underscored?: boolean
  mixins?: ModelMixin[]
  /**
   * Auto-emit ResourceVersion rows on every create/update/delete via
   * VersionService. The `resourceType` is `record:{tableName}`, and the
   * `snapshot` captures the full row state at that point in time, so
   * rollback to any prior version is possible.
   *
   * Off by default — opt in for models where state history matters
   * (orders, invoices, contracts, configurations) and skip it for
   * high-churn ephemeral tables (sessions, log_messages).
   */
  versioned?: boolean
  /**
   * Auto-generate views from the model schema. When `true`, list / form /
   * kanban / search views are synthesised at module load. Any view with
   * the same id provided by the module's `views/index.ts` OVERRIDES the
   * auto-generated one — so you can hand-author the form and let the
   * list be generated, or vice versa.
   *
   * Use a config object for finer control:
   *
   *   autoView: true
   *   autoView: { list: true, form: true, kanban: false, search: true }
   *   autoView: {
   *     list:   { fields: ['name','status','total'], limit: 50 },
   *     form:   { excludeFields: ['internalNotes','aiMetadata'] },
   *     kanban: { headerField: 'name', subtitleField: 'partnerId', colorField: 'state' },
   *   }
   */
  autoView?: boolean | AutoViewConfig
  /** AI metadata — makes this model AI-first with semantic descriptions and context */
  ai?: ModelAI
  indexes?: Array<{
    fields: string[]
    unique?: boolean
    type?: 'btree' | 'hash' | 'gin' | 'gist'
    where?: string
  }>
  constraints?: Array<{
    type: 'check' | 'unique' | 'foreign'
    fields?: string[]
    check?: string
    reference?: string
  }>
  triggers?: Array<{
    name: string
    when: 'before' | 'after'
    event: 'insert' | 'update' | 'delete'
    forEach?: 'row' | 'statement'
    function: string
  }>
}

export interface QueryOptions {
  where?: Record<string, any>
  /** Full domain expression (AND/OR/NOT, all operators, dot notation, context variables) */
  domain?: Domain
  select?: string[] | Record<string, boolean>
  include?: Record<string, boolean | QueryOptions>
  exclude?: string[]
  orderBy?: Record<string, 'asc' | 'desc'> | string[]
  groupBy?: string[]
  having?: Record<string, any>
  limit?: number
  offset?: number
  raw?: boolean
  transaction?: any
  lock?: 'update' | 'share' | 'none'
  cache?: boolean | number
  distinct?: boolean | string[]
  cursor?: { after?: string; before?: string; field?: string }
}

/**
 * Per-view-type override knobs for the AutoViewGenerator.
 * Set `false` to disable a single view type even when `autoView: true`.
 */
export interface AutoViewTypeConfig {
  /** Whitelist field names — if set, only these fields appear (in order). */
  fields?: string[]
  /** Blacklist field names — drop these from the auto layout. */
  excludeFields?: string[]
  /** Default page size for list/kanban views. */
  limit?: number
  /** Custom view id suffix override (rarely needed). */
  idSuffix?: string
  /** Human label override; defaults to the model's class name. */
  name?: string
}

export interface AutoViewKanbanConfig extends AutoViewTypeConfig {
  /** Field shown as the card title; default: `name` / `title` / first string field. */
  headerField?: string
  /** Field shown beneath the title (subtitle / partner / code). */
  subtitleField?: string
  /** Field whose value drives the card's left-stripe colour. */
  colorField?: string
  /** Field whose value drives kanban grouping; defaults to first enum/selection. */
  groupBy?: string
}

export interface AutoViewSearchConfig extends AutoViewTypeConfig {
  /** Fields the global search bar matches against. */
  searchableFields?: string[]
}

export interface AutoViewCalendarConfig extends AutoViewTypeConfig {
  /** Datetime field for the event start. Auto-detected if omitted. */
  startField?: string
  /** Datetime field for the event end (or duration). Optional. */
  endField?: string
  /** Field used as the event title; defaults to the model's primary name. */
  titleField?: string
  /** Field whose enum value drives event colour. */
  colorField?: string
  /** Default view: month | week | day | agenda. */
  defaultView?: 'month' | 'week' | 'day' | 'agenda'
}

export interface AutoViewTimelineConfig extends AutoViewTypeConfig {
  startField?: string
  endField?: string
  /** Field used to group rows (assignee, project, milestone). */
  groupField?: string
  colorField?: string
}

export interface AutoViewGanttConfig extends AutoViewTimelineConfig {
  /** Field referencing the parent task (self-FK) for hierarchies. */
  parentField?: string
  /** jsonb array of dependency record ids on each row. */
  dependenciesField?: string
  /** Numeric 0-100 field for progress bars. */
  progressField?: string
}

export interface AutoViewGalleryConfig extends AutoViewTypeConfig {
  /** Image URL field (defaults to `imageUrl` / `primaryPhotoUrl` / `coverUrl`). */
  imageField?: string
  /** Subtitle field shown under the title. */
  subtitleField?: string
  /** Field whose value drives card colour stripe. */
  colorField?: string
}

export interface AutoViewTreeConfig extends AutoViewTypeConfig {
  /** Self-FK field used to build the parent → children chain. */
  parentField?: string
  /** Field shown as the expandable row label. */
  labelField?: string
}

export interface AutoViewMapConfig extends AutoViewTypeConfig {
  /** Latitude field. Auto-detected from `coordLat`/`lat`/`latitude`. */
  latField?: string
  /** Longitude field. Auto-detected from `coordLng`/`lng`/`longitude`. */
  lngField?: string
  /** Title shown in the popup. */
  titleField?: string
  /** Field that drives marker colour. */
  colorField?: string
}

export interface AutoViewActivityConfig extends AutoViewTypeConfig {
  /** User/actor FK field. */
  actorField?: string
  /** Timestamp field that anchors the event. */
  timeField?: string
  /** Free-text action/event field. */
  actionField?: string
}

export interface AutoViewPivotConfig extends AutoViewTypeConfig {
  /** Default row dimension(s). */
  rows?: string[]
  /** Default column dimension(s). */
  columns?: string[]
  /** Numeric fields to aggregate. */
  measures?: Array<{ field: string; agg: 'sum' | 'avg' | 'min' | 'max' | 'count' }>
}

export interface AutoViewGraphConfig extends AutoViewTypeConfig {
  /** Chart type for the default rendering. */
  chartType?: 'bar' | 'line' | 'area' | 'pie' | 'donut'
  /** X-axis dimension. */
  xField?: string
  /** Y-axis numeric measure(s). */
  yFields?: string[]
  /** Group/stack dimension. */
  seriesField?: string
}

export interface AutoViewHeatmapConfig extends AutoViewTypeConfig {
  /** Datetime field driving the heat cells. */
  dateField?: string
  /** Numeric field whose value sets cell intensity (default: row count). */
  valueField?: string
}

export interface AutoViewBoxConfig extends AutoViewTypeConfig {
  /** Field shown as the card header. */
  headerField?: string
  /** Two-line description field. */
  descriptionField?: string
  /** Image field for the card cover. */
  coverField?: string
}

export interface AutoViewOrgChartConfig extends AutoViewTypeConfig {
  /** Manager / parent FK field. */
  managerField?: string
  /** Photo URL field. */
  avatarField?: string
  /** Subtitle field (title / department). */
  subtitleField?: string
}

export interface AutoViewChatConfig extends AutoViewTypeConfig {
  /** Sender / author FK field. */
  senderField?: string
  /** Field holding the message body. */
  bodyField?: string
  /** Timestamp field. */
  timeField?: string
  /** Thread / channel FK field used to group messages. */
  threadField?: string
}

export interface AutoViewDocConfig extends AutoViewTypeConfig {
  /** Rich-text / markdown field rendered as the document body. */
  bodyField?: string
  /** Title field. */
  titleField?: string
}

export interface AutoViewFunnelConfig extends AutoViewTypeConfig {
  /** Enum stage field driving the funnel buckets. */
  stageField?: string
  /** Numeric field summed per stage (default: row count). */
  valueField?: string
}

export interface AutoViewConfig {
  list?: boolean | AutoViewTypeConfig
  form?: boolean | AutoViewTypeConfig
  kanban?: boolean | AutoViewKanbanConfig
  search?: boolean | AutoViewSearchConfig

  // ── Date-driven ─────────────────────────────────────────────────
  calendar?: boolean | AutoViewCalendarConfig
  timeline?: boolean | AutoViewTimelineConfig
  gantt?: boolean | AutoViewGanttConfig
  heatmap?: boolean | AutoViewHeatmapConfig

  // ── Media / visual ──────────────────────────────────────────────
  gallery?: boolean | AutoViewGalleryConfig
  box?: boolean | AutoViewBoxConfig
  map?: boolean | AutoViewMapConfig

  // ── Hierarchy ───────────────────────────────────────────────────
  tree?: boolean | AutoViewTreeConfig
  org_chart?: boolean | AutoViewOrgChartConfig
  mindmap?: boolean | AutoViewTreeConfig

  // ── Activity / streams ──────────────────────────────────────────
  activity?: boolean | AutoViewActivityConfig
  chat?: boolean | AutoViewChatConfig

  // ── Analytics ───────────────────────────────────────────────────
  pivot?: boolean | AutoViewPivotConfig
  graph?: boolean | AutoViewGraphConfig
  funnel?: boolean | AutoViewFunnelConfig

  // ── Rich content ────────────────────────────────────────────────
  doc?: boolean | AutoViewDocConfig

  /** Module code attribution on the seeded View row. */
  module?: string
  /** Drop these fields from EVERY auto view. */
  excludeFields?: string[]
  /** When true, emit every view type whose detection criteria match the schema. */
  all?: boolean
}
