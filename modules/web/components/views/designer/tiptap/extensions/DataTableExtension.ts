import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import DataTableView from '../nodeviews/DataTableView'

export interface DataTableColumn {
  field: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  format?: 'string' | 'number' | 'currency' | 'percent'
}

export interface DataTableOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    dataTable: {
      insertDataTable: (attrs: {
        source: string
        columns: DataTableColumn[]
      }) => ReturnType
    }
  }
}

export const DataTable = Node.create<DataTableOptions>({
  name: 'dataTable',
  group: 'block',
  atom: true,
  draggable: true,

  addOptions() {
    return { HTMLAttributes: {} }
  },

  addAttributes() {
    return {
      source: { default: 'lines' },
      columns: {
        default: [],
        parseHTML: (el) => {
          try {
            return JSON.parse(el.getAttribute('data-columns') || '[]')
          } catch {
            return []
          }
        },
        renderHTML: (attrs) => ({ 'data-columns': JSON.stringify(attrs.columns) }),
      },
      showRowNumbers: { default: false },
      showHeader: { default: true },
      headerBgColor: { default: '#f3f4f6' },
      alternateRowColor: { default: '' },
      showGridLines: { default: true },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-data-table]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { 'data-data-table': '', ...HTMLAttributes }, 'Data Table']
  },

  addNodeView() {
    return ReactNodeViewRenderer(DataTableView)
  },

  addCommands() {
    return {
      insertDataTable:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs,
          })
        },
    }
  },
})
