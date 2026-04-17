import React, { useState, useMemo } from 'react'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Search, Layers, Box, Puzzle, Plug, ChevronDown, ChevronRight } from 'lucide-react'

interface InspectorEntry {
  key: string
  category: string
  hasDefault: boolean
  overrides: Array<{ module?: string; priority: number }>
  extensions: Array<{ module?: string; priority: number }>
  slotEntries: Array<{ module?: string; priority: number }>
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  view: <Layers className="h-3.5 w-3.5 text-blue-500" />,
  field: <Box className="h-3.5 w-3.5 text-green-500" />,
  widget: <Puzzle className="h-3.5 w-3.5 text-purple-500" />,
  layout: <Layers className="h-3.5 w-3.5 text-orange-500" />,
  slot: <Plug className="h-3.5 w-3.5 text-pink-500" />,
}

const CATEGORY_COLORS: Record<string, string> = {
  view: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  field: 'bg-green-500/10 text-green-500 border-green-500/20',
  widget: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  layout: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  slot: 'bg-pink-500/10 text-pink-500 border-pink-500/20',
}

function EntryRow({ entry }: { entry: InspectorEntry }) {
  const [expanded, setExpanded] = useState(false)
  const hasDetails = entry.overrides.length > 0 || entry.extensions.length > 0 || entry.slotEntries.length > 0
  const isScoped = entry.key.includes(':')
  const [baseKey, scope] = isScoped ? entry.key.split(':') : [entry.key, null]

  return (
    <div className="border-b border-border/50 last:border-0">
      <button
        onClick={() => hasDetails && setExpanded(!expanded)}
        className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-muted/50 transition-colors ${hasDetails ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {hasDetails ? (
          expanded ? <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
        ) : (
          <span className="w-3 shrink-0" />
        )}

        {CATEGORY_ICONS[entry.category] || <Box className="h-3.5 w-3.5 text-muted-foreground" />}

        <code className="font-mono flex-1 truncate">{baseKey}</code>

        {scope && (
          <Badge variant="outline" className="text-[10px] h-4 px-1 font-mono">
            {scope}
          </Badge>
        )}

        {entry.hasDefault && (
          <Badge variant="secondary" className="text-[10px] h-4 px-1">
            default
          </Badge>
        )}

        {entry.overrides.length > 0 && (
          <Badge className={`text-[10px] h-4 px-1 border ${CATEGORY_COLORS.view}`}>
            {entry.overrides.length} override{entry.overrides.length > 1 ? 's' : ''}
          </Badge>
        )}

        {entry.extensions.length > 0 && (
          <Badge className={`text-[10px] h-4 px-1 border ${CATEGORY_COLORS.widget}`}>
            {entry.extensions.length} ext
          </Badge>
        )}

        {entry.slotEntries.length > 0 && (
          <Badge className={`text-[10px] h-4 px-1 border ${CATEGORY_COLORS.slot}`}>
            {entry.slotEntries.length} slot{entry.slotEntries.length > 1 ? 's' : ''}
          </Badge>
        )}
      </button>

      {expanded && hasDetails && (
        <div className="px-8 pb-2 space-y-1">
          {entry.overrides.map((o, i) => (
            <div key={`o-${i}`} className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="text-blue-400">override</span>
              <span>from <strong>{o.module || 'unknown'}</strong></span>
              <span className="opacity-50">priority: {o.priority}</span>
            </div>
          ))}
          {entry.extensions.map((e, i) => (
            <div key={`e-${i}`} className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="text-purple-400">extend</span>
              <span>from <strong>{e.module || 'unknown'}</strong></span>
              <span className="opacity-50">priority: {e.priority}</span>
            </div>
          ))}
          {entry.slotEntries.map((s, i) => (
            <div key={`s-${i}`} className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="text-pink-400">slot</span>
              <span>from <strong>{s.module || 'unknown'}</strong></span>
              <span className="opacity-50">priority: {s.priority}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ComponentInspector() {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)

  const allEntries = useMemo(() => ComponentRegistry.inspectAll(), [])

  const categories = useMemo(() => {
    const cats = new Map<string, number>()
    for (const e of allEntries) {
      cats.set(e.category, (cats.get(e.category) || 0) + 1)
    }
    return Array.from(cats.entries()).sort((a, b) => b[1] - a[1])
  }, [allEntries])

  const filtered = useMemo(() => {
    let results = allEntries
    if (categoryFilter) {
      results = results.filter((e) => e.category === categoryFilter)
    }
    if (search) {
      const q = search.toLowerCase()
      results = results.filter((e) => e.key.toLowerCase().includes(q))
    }
    return results
  }, [allEntries, categoryFilter, search])

  const stats = useMemo(() => {
    const total = allEntries.length
    const withOverrides = allEntries.filter((e) => e.overrides.length > 0).length
    const withExtensions = allEntries.filter((e) => e.extensions.length > 0).length
    const totalSlots = allEntries.reduce((sum, e) => sum + e.slotEntries.length, 0)
    return { total, withOverrides, withExtensions, totalSlots }
  }, [allEntries])

  return (
    <div className="flex flex-col h-full text-xs">
      {/* Stats bar */}
      <div className="flex items-center gap-3 px-3 py-2 border-b border-border/50 bg-muted/30">
        <span className="text-muted-foreground">{stats.total} keys</span>
        <span className="text-blue-400">{stats.withOverrides} overrides</span>
        <span className="text-purple-400">{stats.withExtensions} extensions</span>
        <span className="text-pink-400">{stats.totalSlots} slots</span>
      </div>

      {/* Search + category filter */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border/50">
        <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter keys..."
          className="h-6 text-xs border-0 bg-transparent p-0 focus-visible:ring-0"
        />
      </div>

      {/* Category pills */}
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-border/50 flex-wrap">
        <button
          onClick={() => setCategoryFilter(null)}
          className={`px-2 py-0.5 rounded-full text-[10px] transition-colors ${
            !categoryFilter ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80 text-muted-foreground'
          }`}
        >
          All
        </button>
        {categories.map(([cat, count]) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
            className={`px-2 py-0.5 rounded-full text-[10px] transition-colors flex items-center gap-1 ${
              categoryFilter === cat ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80 text-muted-foreground'
            }`}
          >
            {cat} <span className="opacity-60">{count}</span>
          </button>
        ))}
      </div>

      {/* Entries list */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center h-20 text-muted-foreground">
            No components found
          </div>
        ) : (
          filtered.map((entry) => <EntryRow key={entry.key} entry={entry} />)
        )}
      </div>
    </div>
  )
}
