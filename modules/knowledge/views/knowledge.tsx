'use client'

import React from 'react'
import { KnowledgeGraphView } from '../components/KnowledgeGraphView'
import { EntryEditor } from '../components/EntryEditor'
import { GraphInspector } from '../components/GraphInspector'

/**
 * KnowledgeWorkspaceView — main shell for the Knowledge module.
 *
 * Three columns:
 *   • Left   — entries list + tag/collection filters
 *   • Centre — either the force-directed graph OR the entry
 *              editor, toggled by a tab strip
 *   • Right  — graph inspector (focused node + edges)
 *
 * Resize the columns via CSS only. The graph view auto-resizes to
 * the centre column's bounding box.
 *
 * URL shape (for deep links):
 *   /knowledge                    overview graph
 *   /knowledge/e/:slug            edit entry
 *   /knowledge/n/:nodeId          focus a node in the graph
 *
 * The route layer is the host's responsibility — this component
 * accepts `initialNodeId` and `onPathChange` props so any shell
 * (admin SPA, Studio, embed) can wire it.
 */
interface Props {
  initialNodeId?: string | null
  initialEntrySlug?: string | null
  onPathChange?: (path: string) => void
}

type Mode = 'graph' | 'editor'

export const KnowledgeWorkspaceView: React.FC<Props> = ({
  initialNodeId, initialEntrySlug, onPathChange,
}) => {
  const [mode, setMode] = React.useState<Mode>('graph')
  const [focusNodeId, setFocusNodeId] = React.useState<string | null>(initialNodeId ?? null)
  const [openEntry, setOpenEntry] = React.useState<any | null>(null)
  const [entries, setEntries] = React.useState<any[]>([])
  const [nodes, setNodes] = React.useState<any[]>([])
  const [edges, setEdges] = React.useState<any[]>([])
  const [filter, setFilter] = React.useState('')
  const [graphSize, setGraphSize] = React.useState({ width: 800, height: 600 })
  const centerRef = React.useRef<HTMLDivElement>(null)

  // Initial fetches.
  React.useEffect(() => {
    void fetchGraph().then(({ nodes, edges }) => {
      setNodes(nodes); setEdges(edges)
    })
    void fetchEntries().then(setEntries)
  }, [])

  // Open an entry by slug when prop changes.
  React.useEffect(() => {
    if (!initialEntrySlug) return
    void fetchEntry(initialEntrySlug).then((entry) => {
      if (entry) { setOpenEntry(entry); setMode('editor') }
    })
  }, [initialEntrySlug])

  // Track centre column size so the graph svg stays full-bleed.
  React.useEffect(() => {
    if (!centerRef.current) return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setGraphSize({
          width: Math.max(400, Math.floor(entry.contentRect.width)),
          height: Math.max(400, Math.floor(entry.contentRect.height)),
        })
      }
    })
    ro.observe(centerRef.current)
    return () => ro.disconnect()
  }, [])

  const filteredEntries = filter
    ? entries.filter((e) =>
        (e.title || '').toLowerCase().includes(filter.toLowerCase()) ||
        (e.excerpt || '').toLowerCase().includes(filter.toLowerCase()),
      )
    : entries

  const handleNodeFocus = async (nodeId: string, type: string, _key: string) => {
    setFocusNodeId(nodeId)
    if (type === 'entry') {
      // Lookup the entry from the node's refId.
      const node = nodes.find((n) => n.id === nodeId)
      if (node?.refId) {
        const entry = await fetchEntry(node.refId)
        if (entry) { setOpenEntry(entry); setMode('editor') }
      }
    }
  }

  const handleOpenEntry = async (entry: any) => {
    setOpenEntry(entry); setMode('editor')
    onPathChange?.(`/knowledge/e/${entry.slug}`)
  }

  const handleNewEntry = async () => {
    const created = await createEntry({ title: 'Untitled', body: '' })
    if (created?.entry) {
      setEntries((prev) => [created.entry, ...prev])
      handleOpenEntry(created.entry)
    }
  }

  const handleSaveEntry = async (patch: { title?: string; body?: string }) => {
    if (!openEntry) return
    const result = await updateEntry(openEntry.id, patch)
    if (result?.entry) {
      setOpenEntry(result.entry)
      setEntries((prev) => prev.map((e) => e.id === result.entry.id ? result.entry : e))
      // Refresh the graph so new wiki-links appear in the viz.
      void fetchGraph().then(({ nodes, edges }) => { setNodes(nodes); setEdges(edges) })
    }
  }

  return (
    <div className="flex h-full min-h-0 bg-background">
      {/* Left rail */}
      <aside className="w-64 shrink-0 border-r border-foreground/10 bg-foreground/[0.02] flex flex-col min-h-0">
        <div className="p-3 space-y-2">
          <button
            type="button"
            onClick={handleNewEntry}
            className="w-full h-9 rounded-lg text-sm font-medium text-white shadow-sm hover:opacity-90 transition-opacity"
            style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)' }}
          >
            + New entry
          </button>
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search entries…"
            className="w-full h-8 px-2.5 rounded-md bg-foreground/[0.05] text-xs placeholder:text-foreground/40 border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none"
          />
        </div>
        <div className="flex-1 min-h-0 overflow-auto px-2 pb-3 space-y-0.5">
          {filteredEntries.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => handleOpenEntry(e)}
              className={[
                'w-full text-left px-2.5 py-1.5 rounded-md transition-colors',
                openEntry?.id === e.id ? 'bg-foreground/[0.08]' : 'hover:bg-foreground/[0.04]',
              ].join(' ')}
            >
              <div className="text-[12.5px] font-medium text-foreground/85 truncate">{e.title}</div>
              {e.excerpt && (
                <div className="text-[10.5px] text-foreground/50 truncate">{e.excerpt}</div>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Centre — graph or editor */}
      <main className="flex-1 min-w-0 flex flex-col min-h-0">
        <div className="flex items-center gap-1 px-3 py-1.5 border-b border-foreground/[0.06]">
          <TabBtn active={mode === 'graph'} onClick={() => setMode('graph')}>Graph</TabBtn>
          <TabBtn active={mode === 'editor'} onClick={() => setMode('editor')} disabled={!openEntry}>
            Editor
          </TabBtn>
          <span className="ms-auto text-[11px] text-foreground/45 tabular-nums">
            {nodes.length} nodes · {edges.length} edges
          </span>
        </div>
        <div ref={centerRef} className="flex-1 min-h-0">
          {mode === 'graph' && (
            <KnowledgeGraphView
              nodes={nodes}
              edges={edges}
              focalIds={focusNodeId ? [focusNodeId] : undefined}
              width={graphSize.width}
              height={graphSize.height}
              onNodeFocus={handleNodeFocus}
            />
          )}
          {mode === 'editor' && openEntry && (
            <EntryEditor entry={openEntry} onSave={handleSaveEntry} />
          )}
        </div>
      </main>

      {/* Right — inspector */}
      <GraphInspector nodeId={focusNodeId} onNavigate={(id) => setFocusNodeId(id)} />
    </div>
  )
}

const TabBtn: React.FC<{
  active: boolean
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}> = ({ active, onClick, disabled, children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={[
      'h-7 px-3 rounded-md text-[12px] transition-colors',
      active ? 'bg-foreground/[0.08] text-foreground' : 'text-foreground/55 hover:text-foreground hover:bg-foreground/[0.04]',
      disabled ? 'opacity-40 cursor-not-allowed' : '',
    ].join(' ')}
  >
    {children}
  </button>
)

// ── data ──────────────────────────────────────────────────────────

async function fetchGraph(): Promise<{ nodes: any[]; edges: any[] }> {
  try {
    // Pull a workspace-wide slice. The "all nodes" fetch caps at
    // 500 (server enforced) so this stays cheap for big tenants.
    const nodesRes = await fetch('/api/knowledge/graph/nodes?limit=500', { headers: authHeaders() })
    const nodes = nodesRes.ok ? await nodesRes.json() : []
    // Edges come via the slice endpoint with no focal — we cheat
    // and ask for a slice anchored on every node by using the
    // workspace node as focal w/ 3 hops.
    const sliceRes = await fetch('/api/knowledge/graph/slice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        focal: [{ type: 'workspace', key: 'workspace' }],
        hops: 4,
        maxNodes: 500,
      }),
    })
    const slice = sliceRes.ok ? await sliceRes.json() : { edges: [] }
    return { nodes, edges: slice.edges ?? [] }
  } catch { return { nodes: [], edges: [] } }
}
async function fetchEntries(): Promise<any[]> {
  try {
    const res = await fetch('/api/knowledge/entries?limit=200', { headers: authHeaders() })
    return res.ok ? await res.json() : []
  } catch { return [] }
}
async function fetchEntry(idOrSlug: string): Promise<any | null> {
  try {
    const res = await fetch(`/api/knowledge/entries/${encodeURIComponent(idOrSlug)}`, { headers: authHeaders() })
    return res.ok ? await res.json() : null
  } catch { return null }
}
async function createEntry(input: { title: string; body: string }): Promise<any | null> {
  try {
    const res = await fetch('/api/knowledge/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(input),
    })
    return res.ok ? await res.json() : null
  } catch { return null }
}
async function updateEntry(id: string, patch: { title?: string; body?: string }): Promise<any | null> {
  try {
    const res = await fetch(`/api/knowledge/entries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(patch),
    })
    return res.ok ? await res.json() : null
  } catch { return null }
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
