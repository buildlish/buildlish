/**
 * Visual Report Template Types
 *
 * Templates use a three-zone layout model:
 * - Header zone: fixed-height, repeats on every page, elements freely positioned
 * - Body zone: flow-based, auto-paginates, DataTable elements expand with data
 * - Footer zone: fixed-height, repeats on every page, elements freely positioned
 *
 * Stored in ReportTemplate.definition when type='visual'.
 */

// ── Data Sources (multi-model) ──

export interface DataSource {
  /** Reference key used in bindings, e.g. 'orders', 'customers' */
  key: string
  /** Table name of the model */
  model: string
  /** Filter domain */
  domain?: any[]
  /** Fields to fetch (defaults to all) */
  fields?: string[]
  /** Sort order */
  orderBy?: Record<string, 'asc' | 'desc'>
  /** Max records */
  limit?: number
  /** FK field on this model for joining */
  joinField?: string
  /** Target: 'primary.fieldName' or 'sourceKey.fieldName' */
  joinTo?: string
}

// ── Element Style ──

export interface ElementStyle {
  fontFamily?: string
  fontSize?: number
  fontWeight?: 'normal' | 'bold'
  fontStyle?: 'normal' | 'italic'
  color?: string
  backgroundColor?: string
  textAlign?: 'left' | 'center' | 'right'
  verticalAlign?: 'top' | 'middle' | 'bottom'
  borderWidth?: number
  borderColor?: string
  borderStyle?: 'solid' | 'dashed' | 'dotted'
  borderRadius?: number
  padding?: { top: number; right: number; bottom: number; left: number }
  opacity?: number
}

// ── Display Conditions ──

export interface DisplayRule {
  /** Field path, e.g. 'record.status' */
  field: string
  operator: 'equals' | 'not_equals' | 'in' | 'not_in' | 'is_empty' | 'is_not_empty'
  value?: any
}

// ── Element Types ──

export type VisualElementType =
  | 'text'
  | 'data_field'
  | 'image'
  | 'data_table'
  | 'chart'
  | 'barcode'
  | 'qrcode'
  | 'shape'
  | 'line'
  | 'spacer'

/** Base for all visual elements — position in mm within zone */
export interface BaseElement {
  id: string
  type: VisualElementType
  /** X position in mm from zone left edge */
  x: number
  /** Y position in mm from zone top edge */
  y: number
  /** Width in mm */
  width: number
  /** Height in mm (or 'auto' for text elements) */
  height: number
  /** Rotation in degrees */
  rotation?: number
  style?: ElementStyle
  displayRule?: DisplayRule
  /** Lock element from editing */
  locked?: boolean
}

/** Static or placeholder text */
export interface TextElement extends BaseElement {
  type: 'text'
  /** Text content, may include {{placeholders}} */
  content: string
  richText?: boolean
}

/** Data-bound field that resolves to a value */
export interface DataFieldElement extends BaseElement {
  type: 'data_field'
  /** Binding path, e.g. 'record.name', 'company.logo', 'customers.email' */
  binding: string
  format?: 'string' | 'number' | 'currency' | 'date' | 'datetime' | 'percent' | 'boolean'
  prefix?: string
  suffix?: string
  /** Text shown when value is empty */
  emptyText?: string
}

/** Static or data-bound image */
export interface ImageElement extends BaseElement {
  type: 'image'
  source: 'static' | 'data'
  /** URL for static images */
  staticUrl?: string
  /** Binding path for data-bound images, e.g. 'company.logo' */
  binding?: string
  fit?: 'contain' | 'cover' | 'fill'
}

/** Data table — expands vertically based on data rows */
export interface DataTableElement extends BaseElement {
  type: 'data_table'
  /** Data source key from dataSources or context, e.g. 'lines' */
  source: string
  columns: DataTableColumn[]
  showRowNumbers?: boolean
  showHeader?: boolean
  headerStyle?: ElementStyle
  rowStyle?: ElementStyle
  alternateRowColor?: string
  showGridLines?: boolean
  /** Row height in mm (default 6) */
  rowHeight?: number
}

export interface DataTableColumn {
  field: string
  label: string
  /** Width as percentage of table width (0-100) */
  width: number
  format?: 'string' | 'number' | 'currency' | 'percent'
  align?: 'left' | 'center' | 'right'
  style?: ElementStyle
  aggregate?: 'sum' | 'avg' | 'count' | 'min' | 'max'
}

/** Chart element */
export interface ChartElement extends BaseElement {
  type: 'chart'
  chartType: 'bar' | 'line' | 'pie' | 'donut'
  /** Data source key */
  source: string
  labelField: string
  valueField: string
  colors?: string[]
  showLegend?: boolean
}

/** Barcode element */
export interface BarcodeElement extends BaseElement {
  type: 'barcode'
  /** Binding path for barcode value */
  binding: string
  barcodeType: 'code128' | 'code39' | 'ean13' | 'ean8'
}

/** QR code element */
export interface QrCodeElement extends BaseElement {
  type: 'qrcode'
  /** Binding path or static value for QR content */
  binding: string
}

/** Shape element */
export interface ShapeElement extends BaseElement {
  type: 'shape'
  shapeType: 'rectangle' | 'circle' | 'rounded_rectangle'
  fillColor?: string
  strokeColor?: string
  strokeWidth?: number
}

/** Line element */
export interface LineElement extends BaseElement {
  type: 'line'
  /** End point X relative to element origin (mm) */
  x2: number
  /** End point Y relative to element origin (mm) */
  y2: number
  strokeColor?: string
  strokeWidth?: number
  strokeStyle?: 'solid' | 'dashed' | 'dotted'
}

/** Transparent spacer */
export interface SpacerElement extends BaseElement {
  type: 'spacer'
}

/** Union of all element types */
export type VisualElement =
  | TextElement
  | DataFieldElement
  | ImageElement
  | DataTableElement
  | ChartElement
  | BarcodeElement
  | QrCodeElement
  | ShapeElement
  | LineElement
  | SpacerElement

// ── Zone & Template Definition ──

export interface ZoneDefinition {
  /** Zone height in mm */
  height: number
  elements: VisualElement[]
}

/** Stored in ReportTemplate.definition when type='visual' */
export interface VisualTemplateDefinition {
  type: 'visual'

  // Paper & Layout
  paperSize: string
  orientation: 'portrait' | 'landscape'
  margins: { top: number; right: number; bottom: number; left: number }

  // Three zones
  header: ZoneDefinition
  body: ZoneDefinition
  footer: ZoneDefinition

  // Multi-model data sources
  dataSources: DataSource[]
  /** Relation resolution map for record context, e.g. { customer: 'customerId', lines: 'lines' } */
  context: Record<string, string>
  currency?: { field: string }
  watermark?: { field: string; values: string[] }

  // Styling defaults
  defaultFont: string
  defaultFontSize: number
  accentColor: string

  // Designer settings
  gridSize: number
  showGrid?: boolean
}

// ── Render Options ──

export interface VisualRenderOptions {
  paperSize?: { width: number; height: number }
  title?: string
}
