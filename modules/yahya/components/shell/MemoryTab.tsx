'use client'

import React from 'react'
import { Brain, Pin, PinOff, Trash2, Search } from 'lucide-react'

/**
 * MemoryTab — drop-in panel for browsing what Yahya remembers about
 * the workspace.
 *
 * Backed by /api/ai/memories (GET / pin / delete). Designed to live
 * INSIDE the conversation sidebar as a second tab, or in any host
 * that wants a compact memory inspector — it doesn't import the
 * conversation store, so it can be mounted standalone.
 *
 * Filters: free-text search, kind. Pinned memories sort to the top
 * so users can hoist team-wide facts ("Acme uses NET-30 terms").
 *
 * Caches the list in component state. The server is the source of
 * truth — refresh after pin/delete by re-fetching.
 */
interface MemoryRow {
  id: string
  kind: string
  text: string
  scope: string
  subjectModel?: string | null
  subjectId?: string | null
  confidence?: number
  agentCode?: string | null
  pinned?: boolean
  createdAt: string
  updatedAt: string
}

export const MemoryTab: React.FC = () => {
  const [rows, setRows] = React.useState<MemoryRow[]>([])
  const [loading, setLoading] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [kind, setKind] = React.useState<string | ''>('')

  const refresh = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (kind) params.set('kind', kind)
      params.set('limit', '100')
      const res = await fetch(`/api/ai/memories?${params.toString()}`, {
        headers: authHeaders(),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const list = (await res.json()) as MemoryRow[]
      setRows(Array.isArray(list) ? list : [])
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [query, kind])

  React.useEffect(() => { refresh() }, [refresh])

  const togglePin = async (id: string) => {
    try {
      await fetch(`/api/ai/memories/${id}/pin`, { method: 'POST', headers: authHeaders() })
      refresh()
    } catch { /* ignore */ }
  }

  const remove = async (id: string) => {
    if (!confirm('Forget this memory?')) return
    try {
      await fetch(`/api/ai/memories/${id}`, { method: 'DELETE', headers: authHeaders() })
      refresh()
    } catch { /* ignore */ }
  }

  // Pinned first, then by updatedAt desc.
  const sorted = React.useMemo(() => {
    return [...rows].sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return Number(!!b.pinned) - Number(!!a.pinned)
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    })
  }, [rows])

  return (
    <div className="flex flex-col min-h-0 h-full">
      <div className="p-3 space-y-2 border-b border-foreground/[0.06]">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search memories"
            className="w-full h-8 pl-8 pr-2 rounded-md bg-foreground/[0.05] text-xs placeholder:text-foreground/40 border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 overflow-auto">
          {(['', 'fact', 'preference', 'event', 'insight', 'core'] as const).map((k) => (
            <button
              key={k || 'all'}
              type="button"
              onClick={() => setKind(k)}
              className={[
                'text-[10.5px] uppercase tracking-wider px-2 h-6 rounded-full whitespace-nowrap transition-colors',
                kind === k
                  ? 'bg-foreground/[0.1] text-foreground'
                  : 'text-foreground/50 hover:text-foreground/75 hover:bg-foreground/[0.04]',
              ].join(' ')}
            >
              {k || 'all'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-2 py-2 space-y-1.5">
        {loading && <div className="text-center text-[12px] text-foreground/45 p-4">Loading…</div>}
        {!loading && sorted.length === 0 && (
          <div className="text-center text-[12px] text-foreground/45 px-3 py-8">
            <Brain className="h-6 w-6 mx-auto mb-2 text-foreground/30" />
            No memories{kind ? ` for kind "${kind}"` : ''} yet.
          </div>
        )}
        {sorted.map((m) => (
          <MemoryRow key={m.id} memory={m} onPin={togglePin} onDelete={remove} />
        ))}
      </div>
    </div>
  )
}

function MemoryRow({
  memory, onPin, onDelete,
}: { memory: MemoryRow; onPin: (id: string) => void; onDelete: (id: string) => void }) {
  return (
    <div className="group rounded-lg border border-foreground/[0.07] bg-foreground/[0.015] p-2.5 hover:border-foreground/15 transition-colors">
      <div className="flex items-start gap-1.5">
        <span className="text-[10px] uppercase tracking-wider font-semibold text-foreground/40 mt-0.5">
          {memory.kind}
        </span>
        {memory.subjectModel && (
          <span className="text-[10px] text-foreground/50 mt-0.5 truncate">
            · {memory.subjectModel}
          </span>
        )}
        <span className="ms-auto opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onPin(memory.id)}
            aria-label={memory.pinned ? 'Unpin' : 'Pin'}
            title={memory.pinned ? 'Unpin' : 'Pin'}
            className="h-5 w-5 rounded inline-flex items-center justify-center text-foreground/45 hover:text-foreground hover:bg-foreground/[0.06]"
          >
            {memory.pinned ? <Pin className="h-3 w-3" /> : <PinOff className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => onDelete(memory.id)}
            aria-label="Forget"
            title="Forget"
            className="h-5 w-5 rounded inline-flex items-center justify-center text-foreground/45 hover:text-red-500 hover:bg-foreground/[0.06]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </span>
        {memory.pinned && (
          <span className="opacity-100 group-hover:opacity-0 transition-opacity absolute end-3 mt-0.5">
            <Pin className="h-3 w-3 text-amber-500" />
          </span>
        )}
      </div>
      <p className="mt-1 text-[12.5px] text-foreground/80 leading-snug whitespace-pre-wrap break-words">
        {memory.text}
      </p>
      {typeof memory.confidence === 'number' && (
        <div className="mt-1 text-[10px] text-foreground/40">
          {Math.round(memory.confidence * 100)}% · {memory.scope}
        </div>
      )}
    </div>
  )
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
