'use client'

import React from 'react'
import { Network, Sparkles, ExternalLink } from 'lucide-react'

/**
 * SkillsUsedPanel — sidebar chip cloud showing the knowledge-graph
 * nodes the agent walked during recent turns.
 *
 * Hits `/api/knowledge/graph/slice` with the conversation's focal
 * context (model + module + last record). Renders a compact list
 * grouped by node type. Click a chip → caller-handled navigation
 * (open the entry, jump to the skill editor, etc).
 *
 * Mounted in the right rail of the AssistantPanel, between the
 * artifact canvas and the model selector. Stays compact (60-100
 * nodes max) so it doesn't crowd the chat.
 */
interface Props {
  focalModel?: string | null
  focalModuleCode?: string | null
  focalRecordId?: string | null
  /** When set, lights up the chips for skills the agent USED this
   *  turn (highlight ring). Comes from the latest assistant turn's
   *  block list. */
  usedSkillCodes?: string[]
  onNodeClick?: (node: { id: string; type: string; key: string }) => void
}

interface NodeRow {
  id: string
  type: string
  key: string
  title?: string | null
  summary?: string | null
  score: number
  distance: number
}

export const SkillsUsedPanel: React.FC<Props> = ({
  focalModel, focalModuleCode, focalRecordId, usedSkillCodes, onNodeClick,
}) => {
  const [nodes, setNodes] = React.useState<NodeRow[]>([])
  const [loading, setLoading] = React.useState(false)
  const [collapsed, setCollapsed] = React.useState(false)

  React.useEffect(() => {
    const focal: Array<{ type: string; key: string }> = []
    if (focalModel) focal.push({ type: 'model', key: focalModel })
    if (focalModuleCode) focal.push({ type: 'module', key: focalModuleCode })
    if (focal.length === 0) return
    let cancelled = false
    setLoading(true)
    void fetch('/api/knowledge/graph/slice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ focal, hops: 2, maxNodes: 30 }),
    })
      .then((r) => r.json())
      .then((slice) => { if (!cancelled) setNodes(slice?.nodes ?? []) })
      .catch(() => { if (!cancelled) setNodes([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [focalModel, focalModuleCode, focalRecordId])

  const grouped = React.useMemo(() => {
    const m = new Map<string, NodeRow[]>()
    for (const n of nodes) {
      if (!m.has(n.type)) m.set(n.type, [])
      m.get(n.type)!.push(n)
    }
    return Array.from(m.entries())
      .sort((a, b) => TYPE_ORDER.indexOf(a[0]) - TYPE_ORDER.indexOf(b[0]))
  }, [nodes])

  const usedSet = new Set(usedSkillCodes ?? [])

  if (nodes.length === 0 && !loading) return null

  return (
    <div className="border-t border-foreground/[0.06]">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="w-full flex items-center gap-1.5 px-3 py-2 text-[10.5px] uppercase tracking-wider font-semibold text-foreground/45 hover:text-foreground/70"
      >
        <Network className="h-3 w-3" />
        <span>Graph context</span>
        <span className="ms-auto">{nodes.length}</span>
      </button>
      {!collapsed && (
        <div className="px-3 pb-3 space-y-2">
          {grouped.map(([type, rows]) => (
            <div key={type}>
              <div className="text-[9.5px] uppercase tracking-wider text-foreground/40 mb-1">{type}</div>
              <div className="flex flex-wrap gap-1">
                {rows.slice(0, 10).map((n) => {
                  const code = n.key.includes(':') ? n.key.split(':').slice(1).join(':') : n.key
                  const used = type === 'skill' && usedSet.has(code)
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onNodeClick?.({ id: n.id, type: n.type, key: n.key })}
                      title={n.summary || n.title || n.key}
                      className={[
                        'text-[11px] px-2 h-6 rounded-full inline-flex items-center gap-1 transition-colors',
                        used
                          ? 'bg-violet-500/15 text-violet-700 ring-1 ring-violet-500/40'
                          : 'bg-foreground/[0.05] text-foreground/70 hover:bg-foreground/[0.08]',
                      ].join(' ')}
                    >
                      {used && <Sparkles className="h-2.5 w-2.5" />}
                      <span className="truncate max-w-[140px]">{n.title || n.key}</span>
                    </button>
                  )
                })}
                {rows.length > 10 && (
                  <span className="text-[10px] text-foreground/45 self-center">+{rows.length - 10}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const TYPE_ORDER = [
  'workspace', 'module', 'model', 'field', 'relation',
  'skill', 'playbook', 'strategy', 'report', 'entry', 'tag', 'collection',
]

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
