import type { DocumentSection, DocumentContext, TableSection } from './document-types'

/**
 * Lightweight placeholder resolver for document templates.
 * Supports {{path.to.value}} syntax with nested object traversal.
 */
export class DocumentTemplateEngine {
  private static PLACEHOLDER_RE = /\{\{([^}]+)\}\}/g

  /**
   * Resolve all {{placeholders}} in a string.
   * Missing values resolve to empty string.
   */
  static resolve(template: string, context: DocumentContext): string {
    if (!template || typeof template !== 'string') return template || ''

    return template.replace(this.PLACEHOLDER_RE, (_match, path: string) => {
      const value = this.getNestedValue(context, path.trim())
      if (value === null || value === undefined) return ''
      if (value instanceof Date) return value.toLocaleDateString()
      if (typeof value === 'object') return JSON.stringify(value)
      return String(value)
    })
  }

  /**
   * Walk a dotted path to get a nested value from an object.
   */
  private static getNestedValue(obj: any, path: string): any {
    const parts = path.split('.')
    let current = obj

    for (const part of parts) {
      if (current === null || current === undefined) return undefined
      if (typeof current !== 'object') return undefined
      current = current[part]
    }

    return current
  }

  /**
   * Resolve all placeholders in a single section.
   * Returns a deep-cloned section with resolved strings.
   * TableSection: resolves column labels but NOT field references (those come from row data).
   */
  static resolveSection(section: DocumentSection, context: DocumentContext): DocumentSection {
    const clone = JSON.parse(JSON.stringify(section)) as DocumentSection

    switch (clone.type) {
      case 'header':
        // No placeholders in header sections
        break

      case 'document_info':
        clone.title = this.resolve(clone.title, context)
        for (const field of clone.fields) {
          field.label = this.resolve(field.label, context)
          field.value = this.resolve(field.value, context)
        }
        break

      case 'parties':
        for (const col of clone.columns) {
          col.title = this.resolve(col.title, context)
          col.lines = col.lines.map(line => this.resolve(line, context))
        }
        break

      case 'table':
        // Resolve column labels but NOT field names (those index into row data)
        for (const col of (clone as TableSection).columns) {
          col.label = this.resolve(col.label, context)
        }
        break

      case 'totals':
        for (const row of clone.rows) {
          row.label = this.resolve(row.label, context)
          row.value = this.resolve(row.value, context)
        }
        break

      case 'text':
        clone.content = this.resolve(clone.content, context)
        break

      case 'html':
        clone.content = this.resolve(clone.content, context)
        break

      case 'signature':
        for (const col of clone.columns) {
          col.label = this.resolve(col.label, context)
        }
        break

      // spacer, page_break — nothing to resolve
    }

    return clone
  }

  /**
   * Resolve all sections in a template.
   */
  static resolveAllSections(
    sections: DocumentSection[],
    context: DocumentContext
  ): DocumentSection[] {
    return sections.map(s => this.resolveSection(s, context))
  }
}
