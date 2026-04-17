import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import MergeFieldView from '../nodeviews/MergeFieldView'

export interface MergeFieldOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    mergeField: {
      insertMergeField: (attrs: { field: string; label: string; format?: string }) => ReturnType
    }
  }
}

export const MergeField = Node.create<MergeFieldOptions>({
  name: 'mergeField',
  group: 'inline',
  inline: true,
  atom: true,

  addOptions() {
    return { HTMLAttributes: {} }
  },

  addAttributes() {
    return {
      field: { default: '' },
      label: { default: '' },
      format: { default: 'string' },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-merge-field]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        'data-merge-field': HTMLAttributes.field,
        class: 'merge-field-chip',
      }),
      `{{${HTMLAttributes.field}}}`,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(MergeFieldView)
  },

  addCommands() {
    return {
      insertMergeField:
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
