'use client'

import React from 'react'

/**
 * GraphInspector — right rail shown when a node is focused.
 *
 * Loads `/api/knowledge/graph/nodes/:id` which returns the node
 * plus a 1-hop slice. Renders the node's summary on top, then
 * three sections:
 *
 *   • Outbound links   — what THIS node points at
 *   • Backlinks        — what points AT this node
 *   • Related          — same neighbourhood, ranked by score
 *
 * Click a link → onNavigate(nodeId) so the host can re-focus the
 * graph + (when applicable) open the underlying entry/skill/etc.
 *
 * Used in both the standalone Knowledge view and (via the
 * AssistantPanel sidebar) inside Yahya — "which nodes did the
 * agent walk this turn?".
 */
interface InspectorNode {
  id: string
  type: string
  key: string
  title?: string | null
  summary?: string | null
  score?: number
  refModel?: string | null
  refId?: string | null
}

interface Slice {
  nodes: InspectorNode[]
  edges: Array<{ fromNodeId: string; toNodeId: string; edgeType: string; weight: number }>
}

interface Props {
  nodeId: string | null
  onNavigate?: (nodeId: string) => void
}

export const GraphInspector: React.FC<Props> = ({ nodeId, onNavigate }) => {
  const [node, setNode] = React.useState<InspectorNode | null>(null)
  const [slice, setSlice] = React.useState<Slice | null>(null)
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!nodeId) { setNode(null); setSlice(null); return }
    let cancelled = false
    setLoading(true)
    void fetch(`/api/knowledge/graph/nodes/${nodeId}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return
        setNode(json?.node ?? null)
        setSlice(json?.slice ?? null)
      })
      .catch(() => { if (!cancelled) { setNode(null); setSlice(null) } })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [nodeId])

  if (!nodeId) {
    return (
      <aside className="w-72 shrink-0 border-l border-foreground/10 bg-foreground/[0.015] p-4 text-[12px] text-foreground/55">
        Select a node to inspect.
      </aside>
    )
  }
  if (loading || !node) {
    return (
      <aside className="w-72 shrink-0 border-l border-foreground/10 p-4 text-[12px] text-foreground/55">
        Loading…
      </aside>
    )
  }

  const outbound: InspectorNode[] = []
  const inbound: InspectorNode[] = []
  const byId = new Map<string, InspectorNode>()
  for (const n of slice?.nodes ?? []) byId.set(n.id, n)
  for (const e of slice?.edges ?? []) {
    if (e.fromNodeId === node.id) {
      const t = byId.get(e.toNodeId); if (t) outbound.push(t)
    }
    if (e.toNodeId === node.id) {
      const f = byId.get(e.fromNodeId); if (f) inbound.push(f)
    }
  }

  return (
    <aside className="w-72 shrink-0 border-l border-foreground/10 bg-foreground/[0.015] flex flex-col min-h-0">
      <div className="p-4 border-b border-foreground/[0.06]">
        <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/45 mb-1">
          {node.type}
        </div>
        <div className="font-semibold text-foreground/85">{node.title || node.key}</div>
        <div className="text-[10.5px] text-foreground/45 mt-0.5 font-mono">{node.key}</div>
        {node.summary && (
          <p className="mt-2 text-[12.5px] text-foreground/75 leading-snug">{node.summary}</p>
        )}
        {typeof node.score === 'number' && (
          <div className="mt-2 text-[10px] text-foreground/45">
            score {node.score.toFixed(2)}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-3 py-2 space-y-3 text-[12px]">
        <Section title="Outbound" items={outbound} onNavigate={onNavigate} />
        <Section title="Backlinks" items={inbound} onNavigate={onNavigate} />
      </div>
    </aside>
  )
}

const Section: React.FC<{
  title: string
  items: InspectorNode[]
  onNavigate?: (id: string) => void
}> = ({ title, items, onNavigate }) => {
  if (items.length === 0) return null
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/45 mb-1.5">
        {title} ({items.length})
      </div>
      <div className="space-y-0.5">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => onNavigate?.(it.id)}
            className="w-full text-left rounded-md p-1.5 hover:bg-foreground/[0.05]"
          >
            <div className="text-[10px] uppercase tracking-wider text-foreground/45">{it.type}</div>
            <div className="text-foreground/85 truncate">{it.title || it.key}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
