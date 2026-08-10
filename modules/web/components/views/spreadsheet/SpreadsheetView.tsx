import React from 'react'
import { Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useModelSearch } from '@/hooks/useModelQuery'
import { useUpdateRecord } from '@/hooks/useModelMutations'
import { toast } from 'sonner'

/**
 * SpreadsheetView — virtualized editable grid for large datasets.
 *
 * Differences vs TableView:
 *   • Manual row virtualization — only the visible band + a small
 *     overscan is rendered, so 10k+ rows scroll smoothly without a
 *     third-party windowing dep.
 *   • Excel-style cell refs (A1, B12). The formula bar at the top
 *     shows the active cell and lets the user edit the raw value.
 *   • Sticky header + row-number gutter.
 *
 * No formula engine — values are plain scalars. Bringing one in (e.g.
 * hyperformula) is a one-extension swap at the cell-render layer.
 *
 * Definition:
 *   model:     the table to query
 *   fields:    column order — same shape as TableView's `fields`
 *   limit:     server-side row cap (defaults 1000; use higher for
 *              real-data sweeps, capped here at 10k to stay sane)
 *   rowHeight: optional row pixel height. Defaults 32.
 */

interface Props {
  definition: any
  token: string
}

interface ColumnDef {
  key: string
  label: string
  type: string
  readonly?: boolean
  width?: number
}

const SYSTEM_FIELDS = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId'])
const DEFAULT_ROW_HEIGHT = 32
const HEADER_HEIGHT = 32
const ROW_NUMBER_WIDTH = 56
const DEFAULT_COL_WIDTH = 140
const OVERSCAN = 6

function columnsFromDef(def: any): ColumnDef[] {
  const fields = def?.fields || {}
  const cols = Object.entries(fields)
    .filter(([key]) => !SYSTEM_FIELDS.has(key))
    .map(([key, f]: [string, any]) => ({
      key,
      label: f?.string || key,
      type: f?.type || 'string',
      readonly: !!f?.readonly,
      width: f?.width || DEFAULT_COL_WIDTH,
    }))
  return cols
}

/** Excel column letters: 0→A, 25→Z, 26→AA, … */
function columnLetter(index: number): string {
  let n = index
  let s = ''
  do {
    s = String.fromCharCode(65 + (n % 26)) + s
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return s
}

export const SpreadsheetView: React.FC<Props> = ({ definition, token }) => {
  const model: string | undefined = definition?.model
  const inlineData: any[] | undefined = definition?.data
  const isInline = !model && Array.isArray(inlineData)
  const limit = Math.min(definition?.limit ?? 1000, 10000)
  const rowHeight = definition?.rowHeight ?? DEFAULT_ROW_HEIGHT

  const cols = React.useMemo(() => columnsFromDef(definition), [definition])

  const { data: searchResult, isLoading } = useModelSearch({
    model: model || '',
    params: { limit, orderBy: definition?.orderBy, domain: definition?.filters },
    enabled: !!model,
  } as any)

  const rows: any[] = isInline
    ? (inlineData || []).slice(0, limit)
    : (searchResult?.data as any[]) || []

  const updateMutation = useUpdateRecord({ model: model || '', token })

  // ── Virtualization window ─────────────────────────────────────────
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const [viewportH, setViewportH] = React.useState(600)

  React.useEffect(() => {
    if (!containerRef.current) return
    setViewportH(containerRef.current.clientHeight - HEADER_HEIGHT)
    const ro = new ResizeObserver(() => {
      if (containerRef.current) setViewportH(containerRef.current.clientHeight - HEADER_HEIGHT)
    })
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN)
  const visibleCount = Math.ceil(viewportH / rowHeight) + OVERSCAN * 2
  const endRow = Math.min(rows.length, startRow + visibleCount)
  const offsetY = startRow * rowHeight
  const visible = rows.slice(startRow, endRow)
  const totalH = rows.length * rowHeight

  // ── Active cell + editing ─────────────────────────────────────────
  const [active, setActive] = React.useState<{ r: number; c: number } | null>(null)
  const [editing, setEditing] = React.useState<{ r: number; c: number } | null>(null)
  const [editValue, setEditValue] = React.useState('')

  const beginEdit = (r: number, c: number) => {
    const col = cols[c]
    if (!col || col.readonly) return
    setEditing({ r, c })
    setEditValue(String(rows[r]?.[col.key] ?? ''))
  }

  const commitEdit = async () => {
    if (!editing) return
    const col = cols[editing.c]
    const row = rows[editing.r]
    if (!col || !row) return
    const current = row[col.key]
    const next = coerce(editValue, col.type)
    setEditing(null)
    if (next === current) return
    if (isInline) {
      // Inline data — mutate the array directly (caller controls).
      row[col.key] = next
      return
    }
    if (!model) return
    try {
      await updateMutation.mutateAsync({ id: row.id, data: { [col.key]: next } })
    } catch (e: any) {
      toast.error(`Update failed: ${e.message}`)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editing) return // Editor owns keys while open
    if (!active) return
    const { r, c } = active
    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      beginEdit(r, c)
      return
    }
    const move = (dr: number, dc: number) => {
      e.preventDefault()
      const nr = Math.min(rows.length - 1, Math.max(0, r + dr))
      const nc = Math.min(cols.length - 1, Math.max(0, c + dc))
      setActive({ r: nr, c: nc })
      // Scroll the active row into view.
      if (containerRef.current) {
        const top = nr * rowHeight
        const bottom = top + rowHeight
        const st = containerRef.current.scrollTop
        if (top < st) containerRef.current.scrollTop = top
        else if (bottom > st + viewportH) containerRef.current.scrollTop = bottom - viewportH
      }
    }
    if (e.key === 'ArrowUp') return move(-1, 0)
    if (e.key === 'ArrowDown') return move(1, 0)
    if (e.key === 'ArrowLeft') return move(0, -1)
    if (e.key === 'ArrowRight' || e.key === 'Tab') return move(0, e.shiftKey ? -1 : 1)
  }

  if (model && isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin me-2" /> Loading…
      </div>
    )
  }

  const activeCellRef = active ? `${columnLetter(active.c)}${active.r + 1}` : ''
  const activeColKey = active ? cols[active.c]?.key : undefined
  const activeCellValue = active && activeColKey ? rows[active.r]?.[activeColKey] : ''

  return (
    <div
      className="h-full w-full flex flex-col bg-background"
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Formula bar */}
      <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-1.5 text-xs">
        <span className="font-mono font-semibold w-12 tabular-nums">{activeCellRef || '—'}</span>
        <Input
          className="h-7 flex-1 font-mono"
          value={editing && active ? editValue : String(activeCellValue ?? '')}
          readOnly={!editing}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { commitEdit(); }
            if (e.key === 'Escape') setEditing(null)
          }}
          onFocus={() => { if (active && !editing) beginEdit(active.r, active.c) }}
        />
        <span className="text-muted-foreground tabular-nums">{rows.length} rows</span>
      </div>

      {/* Header */}
      <div
        className="flex shrink-0 border-b bg-muted/50 text-xs font-medium select-none"
        style={{ height: HEADER_HEIGHT }}
      >
        <div
          className="border-e bg-muted/70 shrink-0 flex items-center justify-center text-muted-foreground tabular-nums"
          style={{ width: ROW_NUMBER_WIDTH }}
        />
        {cols.map((col, i) => (
          <div
            key={col.key}
            className="border-e px-2 py-1.5 truncate flex items-center gap-1"
            style={{ width: col.width }}
            title={col.label}
          >
            <span className="text-muted-foreground font-mono text-[10px]">{columnLetter(i)}</span>
            <span className="truncate">{col.label}</span>
          </div>
        ))}
      </div>

      {/* Virtualized body */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto outline-none"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        <div style={{ height: totalH, position: 'relative' }}>
          <div
            style={{ transform: `translateY(${offsetY}px)` }}
            className="absolute inset-x-0 top-0"
          >
            {visible.map((row, i) => {
              const r = startRow + i
              return (
                <div
                  key={row.id ?? r}
                  className={cn(
                    'flex border-b text-xs hover:bg-muted/20',
                    active?.r === r && 'bg-primary/5',
                  )}
                  style={{ height: rowHeight }}
                >
                  <div
                    className="border-e bg-muted/30 shrink-0 flex items-center justify-center text-muted-foreground font-mono tabular-nums text-[10px]"
                    style={{ width: ROW_NUMBER_WIDTH }}
                  >
                    {r + 1}
                  </div>
                  {cols.map((col, c) => {
                    const isActive = active?.r === r && active?.c === c
                    const isEditing = editing?.r === r && editing?.c === c
                    return (
                      <div
                        key={col.key}
                        className={cn(
                          'border-e px-2 flex items-center truncate cursor-cell',
                          isActive && 'ring-1 ring-primary z-10',
                          col.readonly && 'bg-muted/20 text-muted-foreground',
                        )}
                        style={{ width: col.width }}
                        onClick={() => setActive({ r, c })}
                        onDoubleClick={() => beginEdit(r, c)}
                      >
                        {isEditing ? (
                          <input
                            autoFocus
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={commitEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); commitEdit() }
                              if (e.key === 'Escape') setEditing(null)
                              if (e.key === 'Tab') { e.preventDefault(); commitEdit() }
                            }}
                            className="w-full bg-background outline-none text-xs"
                          />
                        ) : (
                          <span className="truncate">{formatCell(row[col.key], col.type)}</span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function coerce(raw: string, type: string): unknown {
  if (raw === '') return null
  switch (type) {
    case 'integer':
    case 'number': {
      const n = Number(raw)
      return Number.isFinite(n) ? n : raw
    }
    case 'boolean':
      return /^(true|1|yes)$/i.test(raw)
    case 'json':
      try { return JSON.parse(raw) } catch { return raw }
    default:
      return raw
  }
}

function formatCell(v: unknown, type: string): string {
  if (v == null) return ''
  if (type === 'boolean') return v ? '✓' : ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export default SpreadsheetView
