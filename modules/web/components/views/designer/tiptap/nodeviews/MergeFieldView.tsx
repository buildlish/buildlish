import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'

export default function MergeFieldView({ node }: NodeViewProps) {
  const { field, label } = node.attrs

  return (
    <NodeViewWrapper as="span" className="merge-field-chip" contentEditable={false}>
      {label || field}
    </NodeViewWrapper>
  )
}
