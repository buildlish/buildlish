/**
 * User-definable document template types for professional PDF printing.
 * Templates are stored as JSON in ReportTemplate.definition with type: 'document'.
 */

// ── Section Types ──

export type DocumentSectionType =
  | 'header'
  | 'document_info'
  | 'parties'
  | 'table'
  | 'totals'
  | 'text'
  | 'html'
  | 'spacer'
  | 'page_break'
  | 'signature'

/** Company letterhead — logo + company name/address + accent rule */
export interface HeaderSection {
  type: 'header'
  showLogo?: boolean
  showCompanyDetails?: boolean
  accentColor?: string
}

/** Document title + info fields (date, reference, salesperson, etc.) */
export interface DocumentInfoSection {
  type: 'document_info'
  title: string
  fields: { label: string; value: string }[]
}

/** Bill To / Ship To columns */
export interface PartiesSection {
  type: 'parties'
  columns: {
    title: string
    lines: string[]
  }[]
}

/** Line items table from a one2many relation */
export interface TableColumnDef {
  field: string
  label: string
  width?: number
  align?: 'left' | 'right' | 'center'
  format?: 'string' | 'number' | 'currency' | 'percent'
}

export interface TableSection {
  type: 'table'
  source: string
  columns: TableColumnDef[]
  showRowNumbers?: boolean
  headerBgColor?: string
}

/** Summary totals — right-aligned label/value pairs */
export interface TotalsSection {
  type: 'totals'
  rows: { label: string; value: string; bold?: boolean }[]
}

/** Plain text block with optional formatting */
export interface TextSection {
  type: 'text'
  content: string
  fontSize?: number
  bold?: boolean
  align?: 'left' | 'center' | 'right'
}

/** HTML content block (basic tags rendered to PDF) */
export interface HtmlSection {
  type: 'html'
  content: string
}

/** Vertical spacer */
export interface SpacerSection {
  type: 'spacer'
  height?: number
}

/** Page break */
export interface PageBreakSection {
  type: 'page_break'
}

/** Signature block with columns */
export interface SignatureSection {
  type: 'signature'
  columns: { label: string; showLine?: boolean }[]
}

/** Union of all section types */
export type DocumentSection =
  | HeaderSection
  | DocumentInfoSection
  | PartiesSection
  | TableSection
  | TotalsSection
  | TextSection
  | HtmlSection
  | SpacerSection
  | PageBreakSection
  | SignatureSection

// ── Template Definition ──

/** Stored in ReportTemplate.definition when type='document' */
export interface DocumentTemplateDefinition {
  type: 'document'
  sections: DocumentSection[]
  /** Maps context keys to record fields for auto-fetching relations.
   *  e.g. { customer: 'customerId', lines: 'lines', salesperson: 'salespersonId' } */
  context: Record<string, string>
  /** Auto-show watermark when record field matches values. e.g. { field: 'status', values: ['draft'] } */
  watermark?: { field: string; values: string[] }
  /** Currency field on record for formatting. e.g. { field: 'currencyId' } */
  currency?: { field: string }
  /** Default paper size code (e.g. 'A4') */
  defaultPaperSize?: string
  /** Page orientation — portrait (default) or landscape */
  orientation?: 'portrait' | 'landscape'
}

// ── Render Options ──

export interface DocumentRenderOptions {
  paperSize?: { width: number; height: number }
  accentColor?: string
}

// ── Runtime Context ──

/** Resolved data context passed to template engine and renderer */
export interface DocumentContext {
  record: Record<string, any>
  company: Record<string, any>
  currency?: {
    code: string
    symbol: string
    position: 'before' | 'after'
    decimals: number
  }
  [key: string]: any
}
