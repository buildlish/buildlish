/**
 * Type definitions for TipTap-based document templates (version 2).
 * Stored in ReportTemplate.definition when type='document' and version=2.
 */

/** TipTap JSON content node (simplified) */
export interface TipTapNode {
  type: string
  attrs?: Record<string, any>
  content?: TipTapNode[]
  marks?: TipTapMark[]
  text?: string
}

export interface TipTapMark {
  type: string
  attrs?: Record<string, any>
}

/** Full document definition stored in DB */
export interface TipTapDocumentDefinition {
  type: 'document'
  version: 2
  content: TipTapNode
  header?: TipTapNode
  footer?: TipTapNode
  pageSetup: {
    paperSize: 'A4' | 'Letter' | 'Legal' | 'A3' | 'A5'
    orientation: 'portrait' | 'landscape'
    margins: { top: number; right: number; bottom: number; left: number }
  }
  context: Record<string, string>
  currency?: { field: string }
  watermark?: { field: string; values: string[] }
  defaultFont: string
  defaultFontSize: number
}

/** MergeField custom node attributes */
export interface MergeFieldAttrs {
  field: string
  label: string
  format?: 'string' | 'number' | 'currency' | 'date' | 'percent'
}

/** DataTable custom node attributes */
export interface DataTableAttrs {
  source: string
  columns: DataTableColumnDef[]
  showRowNumbers?: boolean
  showHeader?: boolean
  headerBgColor?: string
  alternateRowColor?: string
  showGridLines?: boolean
}

export interface DataTableColumnDef {
  field: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  format?: 'string' | 'number' | 'currency' | 'percent'
}

/** Check if a definition uses the legacy section-based format */
export function isLegacySectionFormat(def: any): boolean {
  return def?.type === 'document' && Array.isArray(def?.sections) && def?.version !== 2
}

/** Check if a definition uses the TipTap v2 format */
export function isTipTapDocumentFormat(def: any): def is TipTapDocumentDefinition {
  return def?.type === 'document' && def?.version === 2 && def?.content
}
