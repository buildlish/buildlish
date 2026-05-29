import { createElement, Fragment } from 'react'
import type { ReactNode } from 'react'
import { BlockRenderer } from '@/components/blocks/BlockRenderer'
import type { NodeTreeNode } from './buildTree'
import { CodeNodeFrame } from './CodeNodeFrame'

/**
 * Whitelist of HTML tags a node can render as. Anything outside this list
 * falls back to `div` to keep the renderer safe from arbitrary tag injection.
 */
const ALLOWED_TAGS = new Set([
  // Structural
  'div', 'section', 'article', 'main', 'aside', 'header', 'footer', 'nav', 'figure', 'figcaption',
  // Text
  'p', 'span', 'a', 'em', 'strong', 'small', 'mark', 'code', 'pre', 'blockquote', 'time',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  // Lists
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  // Media
  'img', 'picture', 'video', 'audio', 'source', 'iframe', 'svg',
  // Form
  'form', 'input', 'textarea', 'select', 'option', 'label', 'button', 'fieldset', 'legend',
  // Table
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  // Layout
  'hr', 'br',
])

const VOID_TAGS = new Set(['img', 'input', 'br', 'hr', 'source', 'meta', 'link'])

function classNameFromList(list: unknown): string | undefined {
  if (!list) return undefined
  if (Array.isArray(list)) return list.filter((c) => typeof c === 'string' && c.length > 0).join(' ')
  if (typeof list === 'string') return list
  return undefined
}

interface NodeRendererProps {
  node: NodeTreeNode
  /** Slot fills inherited from the nearest enclosing component instance. */
  slots?: Record<string, ReactNode>
}

/**
 * Render a single WebNode and its descendants. Server-component-safe.
 * For Phase 1 this implements:
 *   - element nodes  → real HTML tag with props/classes/styles
 *   - text nodes     → bare text
 *   - block nodes    → delegate to legacy BlockRenderer (migration path)
 *   - component/slot/collection → placeholder (filled in Phase 2+)
 */
export function NodeRenderer({ node, slots }: NodeRendererProps): ReactNode {
  if (node.hidden) return null

  switch (node.nodeType) {
    case 'text':
      return node.textContent ?? null

    case 'block': {
      const code = node.blockCode
      if (!code) return null
      return <BlockRenderer blockType={code} props={(node.props as Record<string, unknown>) ?? {}} />
    }

    case 'component': {
      // Phase 2 will resolve the symbol tree and render it with slot fills.
      // For now, just render children so authors can preview the instance shell.
      return renderChildren(node, slots)
    }

    case 'slot': {
      const slotName = (node.props as { name?: string } | null | undefined)?.name ?? 'default'
      const fill = slots?.[slotName]
      if (fill !== undefined) return fill
      return renderChildren(node, slots)
    }

    case 'collection': {
      // Phase 3 wires WebDataSource. Until then render children once as a fallback.
      return renderChildren(node, slots)
    }

    case 'code': {
      // Render compiled WebCodeComponent inside a sandboxed iframe.
      // CodeNodeFrame is a server component that fetches the compiledJs and
      // emits an <iframe srcDoc=...> with a tiny React 19 runtime.
      if (!node.codeComponentId) {
        return (
          <div
            data-wn={node.id}
            style={{ padding: 12, border: '1px dashed #94a3b8', borderRadius: 8, color: '#64748b', fontSize: 12 }}
          >
            ⟨code: unbound⟩
          </div>
        )
      }
      return (
        <CodeNodeFrame
          nodeId={node.id}
          codeComponentId={node.codeComponentId}
          props={(node.props as Record<string, unknown>) ?? {}}
          name={node.name ?? undefined}
        />
      )
    }

    case 'element':
    default: {
      const rawTag = (node.tag ?? 'div').toLowerCase()
      const tag = ALLOWED_TAGS.has(rawTag) ? rawTag : 'div'
      const baseProps = (node.props as Record<string, unknown>) ?? {}

      const attrs: Record<string, unknown> = {
        ...baseProps,
        'data-wn': node.id,
        className: [classNameFromList(node.classes), baseProps.className as string | undefined]
          .filter(Boolean)
          .join(' ') || undefined,
      }

      if (VOID_TAGS.has(tag)) {
        return createElement(tag, attrs)
      }
      return createElement(tag, attrs, renderChildren(node, slots))
    }
  }
}

function renderChildren(node: NodeTreeNode, slots?: Record<string, ReactNode>): ReactNode {
  if (!node.children || node.children.length === 0) return null
  return (
    <Fragment>
      {node.children.map((child) => (
        <NodeRenderer key={child.id} node={child} slots={slots} />
      ))}
    </Fragment>
  )
}
