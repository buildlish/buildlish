import React, { useState, useMemo, useRef, useEffect } from 'react'
import { Loader2, Save, Undo2, ChevronUp, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { useModelSearch } from '@/hooks/useModelQuery'
import { useCreateRecord, useUpdateRecord } from '@/hooks/useModelMutations'
import { cn } from '@/lib/utils'

/**
 * TableView — Excel-style inline-editable grid.
 *
 *   - Click any cell to edit; Tab / Shift+Tab moves between cells
 *   - Enter commits + moves down; Esc reverts
 *   - Pending edits are highlighted; "Save" commits via the model API
 *   - "Add row" creates an in-memory draft that posts via create on save
 *   - Works with both `model: '...'` (queries Buildlish) and `data: []`
 *     (inline data from Mosaic — read-only when no model is bound)
 *
 * Designed to be the workhorse view: list when you want to browse,
 * table when you want to edit at speed.
 */

interface TableViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
}

interface Cell {
  rowId: string
  field: string
}

type CellValue = string | number | boolean | null

const SYSTEM_FIELDS = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId'])

function uid(): string {
  return `_draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function fieldColumns(def: any): Array<{ key: string; label: string; type: string; readonly?: boolean; options?: any[] }> {
  const fields = def?.fields || {}
  return Object.entries(fields).map(([key, f]: [string, any]) => ({
    key,
    label: f?.string || key,
    type: f?.type || 'string',
    readonly: !!f?.readonly,
    options: f?.options || (f?.enum ? f.enum.map((v: string) => ({ value: v, label: v })) : undefined),
  }))
}

export const TableView: React.FC<TableViewProps> = ({ definition, token, onNavigate }) => {
  const model: string | undefined = definition?.model
  const inlineData: any[] | undefined = definition?.data
  const isInline = !model && Array.isArray(inlineData)
  const columns = useMemo(() => fieldColumns(definition).filter((c) => !SYSTEM_FIELDS.has(c.key)), [definition])

  // Data source: model query OR inline data
  const search = useModelSearch({
    model: model || '',
    token,
    params: { limit: definition?.limit || 50, orderBy: definition?.orderBy },
    enabled: !!model,
  } as any)

  const rows: any[] = useMemo(() => {
    if (isInline) return inlineData || []
    const d = search?.data as any
    return (d?.records || d?.data || d || []) as any[]
  }, [isInline, inlineData, search?.data])

  // Edit state — staged changes keyed by rowId → field → value
  const [edits, setEdits] = useState<Record<string, Record<string, CellValue>>>({})
  const [draftRows, setDraftRows] = useState<any[]>([])
  const [active, setActive] = useState<Cell | null>(null)
  const [sortBy, setSortBy] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const [selection, setSelection] = useState<Set<string>>(new Set())
  const inputRef = useRef<HTMLInputElement>(null)

  const create = useCreateRecord({ model: model || '', token } as any)
  const update = useUpdateRecord({ model: model || '', token } as any)
  const saving = (create as any)?.isPending || (update as any)?.isPending

  // Combined visible rows = persisted + drafts
  const visibleRows = useMemo(() => {
    const all = [...rows, ...draftRows]
    if (!sortBy) return all
    const dir = sortBy.dir === 'asc' ? 1 : -1
    return [...all].sort((a, b) => {
      const av = a?.[sortBy.key]
      const bv = b?.[sortBy.key]
      if (av == null) return dir
      if (bv == null) return -dir
      if (av < bv) return -dir
      if (av > bv) return dir
      return 0
    })
  }, [rows, draftRows, sortBy])

  useEffect(() => {
    if (active && inputRef.current) inputRef.current.focus()
  }, [active])

  const cellValue = (row: any, col: { key: string }): any => {
    const rowId = row.id || row.__draftId
    const edited = edits[rowId]?.[col.key]
    if (edited !== undefined) return edited
    return row[col.key]
  }

  const setCell = (rowId: string, field: string, value: any) => {
    setEdits((prev) => ({
      ...prev,
      [rowId]: { ...(prev[rowId] || {}), [field]: value },
    }))
  }

  const moveCell = (delta: { row?: number; col?: number }) => {
    const a = active
    if (!a) return
    const rowIdx = visibleRows.findIndex((r) => (r.id || r.__draftId) === a.rowId)
    const colIdx = columns.findIndex((c) => c.key === a.field)
    const nextRowIdx = Math.max(0, Math.min(visibleRows.length - 1, rowIdx + (delta.row || 0)))
    const nextColIdx = Math.max(0, Math.min(columns.length - 1, colIdx + (delta.col || 0)))
    const nextRow = visibleRows[nextRowIdx]
    const nextCol = columns[nextColIdx]
    if (!nextRow || !nextCol) return
    setActive({ rowId: nextRow.id || nextRow.__draftId, field: nextCol.key })
  }

  const handleSave = async () => {
    if (isInline) {
      toast.info('Inline data is read-only')
      return
    }
    if (!model) return

    let savedCount = 0
    // Drafts first → create
    for (const draft of draftRows) {
      const data = { ...draft, ...(edits[draft.__draftId] || {}) }
      delete data.__draftId
      try {
        await create.mutateAsync(data)
        savedCount++
      } catch (e: any) {
        toast.error(`Create failed: ${e?.message || e}`)
      }
    }
    // Edits to existing rows → update
    for (const [rowId, changes] of Object.entries(edits)) {
      if (rowId.startsWith('_draft_')) continue
      try {
        await update.mutateAsync({ id: rowId, data: changes })
        savedCount++
      } catch (e: any) {
        toast.error(`Update failed for ${rowId}: ${e?.message || e}`)
      }
    }
    setEdits({})
    setDraftRows([])
    if (savedCount > 0) {
      toast.success(`Saved ${savedCount} row${savedCount === 1 ? '' : 's'}`)
      search?.refetch?.()
    }
  }

  const handleRevert = () => {
    setEdits({})
    setDraftRows([])
  }

  const handleAddRow = () => {
    if (isInline) return
    const draft: any = { __draftId: uid() }
    setDraftRows((prev) => [...prev, draft])
    if (columns[0]) setActive({ rowId: draft.__draftId, field: columns[0].key })
  }

  const handleSort = (key: string) => {
    setSortBy((prev) =>
      !prev || prev.key !== key ? { key, dir: 'asc' } : prev.dir === 'asc' ? { key, dir: 'desc' } : null,
    )
  }

  const editedCount = Object.keys(edits).length + draftRows.length
  const isDirty = editedCount > 0

  // ── Render ──────────────────────────────────────────────────────────
  if (!isInline && search?.isLoading) {
    return <div className="flex items-center justify-center h-32 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin me-2" /> Loading...</div>
  }
  if (!isInline && search?.error) {
    return <div className="flex items-center justify-center h-32 text-destructive text-sm">{String((search as any).error?.message || search.error)}</div>
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b shrink-0 bg-muted/30">
        {!isInline && (
          <Button size="sm" variant="ghost" onClick={handleAddRow}>
            <Plus className="h-3.5 w-3.5 me-1" /> Add row
          </Button>
        )}
        {isDirty && !isInline && (
          <>
            <Badge variant="secondary" className="text-[10px]">{editedCount} change{editedCount === 1 ? '' : 's'}</Badge>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin me-1" /> : <Save className="h-3.5 w-3.5 me-1" />} Save
            </Button>
            <Button size="sm" variant="ghost" onClick={handleRevert}>
              <Undo2 className="h-3.5 w-3.5 me-1" /> Revert
            </Button>
          </>
        )}
        {selection.size > 0 && !isInline && (
          <Button size="sm" variant="ghost" className="text-destructive">
            <Trash2 className="h-3.5 w-3.5 me-1" /> Delete ({selection.size})
          </Button>
        )}
        {isInline && <span className="text-[11px] text-muted-foreground">Inline data — read-only</span>}
        <div className="ms-auto text-[11px] text-muted-foreground">
          {visibleRows.length} rows × {columns.length} columns
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-background z-10 border-b">
            <tr>
              {!isInline && (
                <th className="w-8 px-2 py-1.5 text-left">
                  <Checkbox
                    checked={selection.size > 0 && selection.size === visibleRows.length}
                    onCheckedChange={(v) => {
                      if (v) setSelection(new Set(visibleRows.map((r) => r.id || r.__draftId).filter(Boolean)))
                      else setSelection(new Set())
                    }}
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-2 py-1.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground border-r last:border-r-0 select-none cursor-pointer hover:bg-muted/40"
                  onClick={() => handleSort(col.key)}
                >
                  <div className="flex items-center gap-1">
                    {col.label}
                    {sortBy?.key === col.key &&
                      (sortBy.dir === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={columns.length + (isInline ? 0 : 1)} className="text-center py-8 text-muted-foreground text-sm">
                  No rows
                </td>
              </tr>
            )}
            {visibleRows.map((row) => {
              const rowId = row.id || row.__draftId
              const isDraft = !!row.__draftId
              const isDirtyRow = !!edits[rowId]
              return (
                <tr key={rowId} className={cn('border-b hover:bg-muted/20', isDirtyRow && 'bg-amber-50/40 dark:bg-amber-950/10', isDraft && 'bg-blue-50/40 dark:bg-blue-950/10')}>
                  {!isInline && (
                    <td className="px-2 py-1">
                      <Checkbox
                        checked={selection.has(rowId)}
                        onCheckedChange={(v) => {
                          setSelection((prev) => {
                            const next = new Set(prev)
                            if (v) next.add(rowId)
                            else next.delete(rowId)
                            return next
                          })
                        }}
                      />
                    </td>
                  )}
                  {columns.map((col) => {
                    const isActive = !!active && active.rowId === rowId && active.field === col.key
                    const val = cellValue(row, col)
                    const isEdited = edits[rowId]?.[col.key] !== undefined
                    const readonly = col.readonly || isInline
                    return (
                      <td
                        key={col.key}
                        className={cn('px-2 py-1 border-r last:border-r-0 cursor-text whitespace-nowrap', isEdited && 'font-medium', isActive && 'ring-2 ring-primary ring-inset')}
                        onClick={() => !readonly && setActive({ rowId, field: col.key })}
                        onDoubleClick={() => onNavigate?.('form', row.id)}
                      >
                        {isActive && !readonly ? renderEditor(col, val, (v) => setCell(rowId, col.key, v), {
                          onCommit: () => moveCell({ row: 1 }),
                          onCancel: () => { setActive(null) },
                          onTab: (shift) => moveCell({ col: shift ? -1 : 1 }),
                          inputRef: inputRef as any,
                        }) : renderDisplay(col, val)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Cell renderers ──────────────────────────────────────────────────────

function renderDisplay(col: { type: string; options?: any[] }, val: any) {
  if (val == null || val === '') return <span className="text-muted-foreground">—</span>
  if (col.type === 'boolean' || col.type === 'toggle') return <Checkbox checked={!!val} disabled className="opacity-70" />
  if (col.type === 'selection' || col.type === 'enum' || col.type === 'select') {
    const opt = col.options?.find((o: any) => (o.value ?? o) === val)
    return <Badge variant="secondary" className="text-[10px]">{opt?.label || String(val)}</Badge>
  }
  if (col.type === 'decimal' || col.type === 'money') return <span className="tabular-nums text-right block">{Number(val).toLocaleString()}</span>
  if (col.type === 'datetime' || col.type === 'timestamp') return <span className="text-[12px]">{new Date(val).toLocaleString()}</span>
  if (col.type === 'date') return <span className="text-[12px]">{new Date(val).toLocaleDateString()}</span>
  return <span className="text-[13px]">{String(val)}</span>
}

function renderEditor(
  col: { type: string; options?: any[] },
  val: any,
  onChange: (v: any) => void,
  helpers: { onCommit: () => void; onCancel: () => void; onTab: (shift: boolean) => void; inputRef: React.RefObject<HTMLInputElement> },
) {
  if (col.type === 'boolean' || col.type === 'toggle') {
    return <Checkbox checked={!!val} onCheckedChange={(v) => onChange(!!v)} />
  }
  if (col.type === 'selection' || col.type === 'enum' || col.type === 'select') {
    return (
      <Select value={String(val ?? '')} onValueChange={(v) => { onChange(v); helpers.onCommit() }}>
        <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {(col.options || []).map((o: any) => (
            <SelectItem key={o.value ?? o} value={String(o.value ?? o)} className="text-xs">{o.label || o.value || o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }
  const inputType = col.type === 'integer' || col.type === 'decimal' || col.type === 'money' || col.type === 'number'
    ? 'number'
    : col.type === 'date' ? 'date'
    : col.type === 'datetime' ? 'datetime-local'
    : col.type === 'email' ? 'email'
    : col.type === 'password' ? 'password'
    : col.type === 'url' ? 'url'
    : 'text'
  return (
    <Input
      ref={helpers.inputRef as any}
      type={inputType}
      value={val ?? ''}
      onChange={(e) => onChange(inputType === 'number' ? Number(e.target.value) : e.target.value)}
      onBlur={() => helpers.onCommit()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); helpers.onCommit() }
        else if (e.key === 'Escape') { e.preventDefault(); helpers.onCancel() }
        else if (e.key === 'Tab') { e.preventDefault(); helpers.onTab(e.shiftKey) }
      }}
      className="h-7 text-xs px-1.5"
    />
  )
}
