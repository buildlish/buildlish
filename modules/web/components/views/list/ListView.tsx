import React, { useState, useMemo, useCallback } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getGroupedRowModel,
  getExpandedRowModel,
  flexRender,
  type ColumnDef,
  type Row,
  type ExpandedState,
} from '@tanstack/react-table'
import { renderField as renderFieldShared } from '../fields'
import { ActionButtons } from '../shared/ActionButtons'
import { EmptyState } from '../shared/EmptyState'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { DataPagination } from '@/components/ui/data-pagination'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Plus, Download, Upload, FileText, FileSpreadsheet, FileDown, Loader2, ChevronDown, ChevronRight } from 'lucide-react'
import { saveAs } from 'file-saver'
import { modelToEndpoint } from '@/lib/utils'
import { ImportView } from '../import/ImportView'

import { toast } from 'sonner'
import { useRecordActions } from '@/hooks/useRecordActions'
import { useServerActions } from '@/hooks/useServerActions'
import { RecordActions } from '../shared/RecordActions'
import { ActionToolbar } from '../shared/ActionToolbar'
import type { ToolbarAction } from '../shared/ActionToolbar'
import { useTranslation } from '@/lib/i18n'
import { useColumnResize } from '@/hooks/useColumnResize'
import { ColumnToggle } from '../shared/ColumnToggle'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip'
import { CircleHelp } from 'lucide-react'
import { SortBuilder, type SortRule } from '../shared/SortBuilder'
import { GroupBySelector, groupDataBy } from '../shared/GroupBySelector'
import { BulkActionsBar } from '../shared/BulkActionsBar'
import { useListShortcuts } from '@/hooks/useKeyboardShortcuts'
import { AutoStatusPill } from '@/components/ui/status-indicator'

// TanStack Query hooks
import { useModelList, useViewDefinition } from '@/hooks/useModelQuery'
import {
  useDeleteRecord,
  useBulkDeleteRecords,
  useDuplicateRecord,
  useCreateRecord,
  useUpdateRecord,
} from '@/hooks/useModelMutations'

interface ListViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
  /** Server-side search parameters from ViewRenderer */
  searchParams?: import('@/lib/searchApi').SearchParams
}

export const ListView: React.FC<ListViewProps> = ({ definition, token, onNavigate, searchParams }) => {
  const { t } = useTranslation()

  // ── Pagination & Sort State ──────────────────────────────────────────
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(definition.limit || 20)
  const [sortRules, setSortRules] = useState<SortRule[]>([])
  const [groupByField, setGroupByField] = useState<string | null>(null)

  // ── Dialog State ─────────────────────────────────────────────────────
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showEditForm, setShowEditForm] = useState(false)
  const [editingRecord, setEditingRecord] = useState<any>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)
  const [recordToDelete, setRecordToDelete] = useState<any>(null)
  const [formState, setFormState] = useState<Record<string, any>>({})
  const [exporting, setExporting] = useState(false)
  const [showImport, setShowImport] = useState(false)

  // ── TanStack React Query: data fetching ──────────────────────────────
  const {
    data: queryResult,
    isLoading: loading,
    refetch: refetchData,
  } = useModelList({
    model: definition.model,
    token,
    page,
    pageSize,
    searchParams,
    sortRules,
  })

  const data = queryResult?.data ?? []
  const total = queryResult?.meta?.total ?? 0
  const totalPages = queryResult?.meta?.pages ?? 1

  // Form view definition (lazy-fetched when creating/editing inline)
  const {
    data: formViewData,
    refetch: fetchFormView,
  } = useViewDefinition({
    model: definition.model,
    type: 'form',
    token,
    enabled: false, // only fetch on demand
  })
  const formDefinition = formViewData ?? definition

  // ── Mutations (TanStack) ─────────────────────────────────────────────
  const createMutation = useCreateRecord({ model: definition.model, token })
  const updateMutation = useUpdateRecord({ model: definition.model, token })
  const deleteMutation = useDeleteRecord({ model: definition.model, token })
  const bulkDeleteMutation = useBulkDeleteRecords({ model: definition.model, token })
  const duplicateMutation = useDuplicateRecord({ model: definition.model, token })

  // ── Bound & Server Actions ───────────────────────────────────────────
  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'list', token, () => refetchData()
  )
  const {
    actions: serverActions,
    executeAction: executeServerAction,
  } = useServerActions(definition.model, token, () => refetchData(), undefined, 'list')

  // ── Column Resize + Visibility ───────────────────────────────────────
  const fieldDefs = definition.fields || {}
  const hasActions = definition.edit || definition.delete || boundActions.length > 0

  const columnDefs = useMemo(() =>
    Object.entries(definition.fields || {}).map(([key, def]: [string, any]) => ({
      key,
      label: def.string || key,
      defaultWidth: def.type === 'boolean' ? 80 : def.widget === 'image' ? 80 : 150,
      defaultVisible: def.hidden ? false : undefined,
    })),
    [definition.fields],
  )
  const {
    columns: colConfigs,
    visibleColumns,
    toggleColumn,
    onResizeStart,
    resetWidths,
  } = useColumnResize(`list_${definition.model || ''}`, columnDefs)

  // ── Reset page on search change ──────────────────────────────────────
  const searchParamsKey = searchParams ? JSON.stringify(searchParams) : ''
  const prevSearchRef = React.useRef(searchParamsKey)
  React.useEffect(() => {
    if (prevSearchRef.current !== searchParamsKey) {
      prevSearchRef.current = searchParamsKey
      setPage(1)
    }
  }, [searchParamsKey])

  // ── TanStack Table: Column Definitions ───────────────────────────────

  const renderFieldValue = useCallback((item: any, fieldName: string, fieldDef: any) => {
    const value = fieldName.includes('.')
      ? fieldName.split('.').reduce((obj: any, key: string) => obj?.[key], item)
      : item[fieldName]

    if (value === null || value === undefined) return '-'

    // fieldDef may be missing when callers pass a stale column key. Render
    // the raw value rather than crash so the row stays usable.
    if (!fieldDef) return String(value)

    if (fieldDef.widget === 'image' && value) {
      return <img src={value} alt="" className="h-8 w-8 rounded object-cover" />
    }

    switch (fieldDef.type) {
      case 'datetime':
        return new Date(value).toLocaleString()
      case 'date':
        return new Date(value).toLocaleDateString()
      case 'boolean':
        return value ? '✓' : '✗'
      case 'selection':
        if (fieldDef.widget === 'badge' || fieldDef.widget === 'status') {
          return <AutoStatusPill status={value} />
        }
        return fieldDef.selection?.find((s: any[]) => s[0] === value)?.[1] || value
      default:
        if (typeof value === 'object' && value !== null) {
          if (value.name) return value.name
          if (Array.isArray(value)) return JSON.stringify(value)
          return JSON.stringify(value)
        }
        return value
    }
  }, [])

  const tableColumns = useMemo<ColumnDef<any>[]>(() => {
    const cols: ColumnDef<any>[] = [
      // Checkbox column
      {
        id: '_select',
        header: ({ table: tbl }) => (
          <Checkbox
            checked={tbl.getIsAllPageRowsSelected()}
            onCheckedChange={(checked) => tbl.toggleAllPageRowsSelected(!!checked)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(checked) => row.toggleSelected(!!checked)}
            onClick={(e) => e.stopPropagation()}
            aria-label="Select row"
          />
        ),
        size: 50,
        enableResizing: false,
        enableSorting: false,
        enableGrouping: false,
      },
    ]

    // Data columns from visible field defs.
    // visibleColumns can come from persisted user state (localStorage),
    // so it may contain keys that no longer exist in definition.fields
    // after a view edit. Skip stale columns rather than crash.
    for (const col of visibleColumns) {
      const def = fieldDefs[col.key]
      if (!def) continue
      cols.push({
        id: col.key,
        accessorFn: (row: any) => row[col.key],
        header: () => {
          const helpText = def?.help ? t(def.help) : undefined
          return (
            <span className="inline-flex items-center gap-1">
              {t(def?.string || col.label)}
              {helpText && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <CircleHelp className="h-3.5 w-3.5 text-muted-foreground cursor-help shrink-0" />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs font-normal">
                      {helpText}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </span>
          )
        },
        cell: ({ row }) => renderFieldValue(row.original, col.key, def),
        size: col.width,
        minSize: col.minWidth,
        enableGrouping: true,
      })
    }

    // Actions column
    if (hasActions) {
      cols.push({
        id: '_actions',
        header: () => <span className="text-end block">{t('base.view.actions')}</span>,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <RecordActions
              record={row.original}
              actions={boundActions}
              onExecute={executeAction}
              isLoading={isActionLoading}
            />
            {(definition.edit || definition.delete) && (
              <ActionButtons
                record={row.original}
                onOpen={onNavigate ? (record: any) => onNavigate('form', record.id, 'view') : undefined}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onDuplicate={handleDuplicate}
                showOpen={!!onNavigate}
                showEdit={definition.edit !== false}
                showDelete={definition.delete !== false}
                showDuplicate={true}
              />
            )}
          </div>
        ),
        size: 80,
        enableResizing: false,
        enableSorting: false,
        enableGrouping: false,
      })
    }

    return cols
  }, [visibleColumns, fieldDefs, hasActions, boundActions, definition, t, onNavigate, renderFieldValue, executeAction, isActionLoading])

  // ── TanStack Table Instance ──────────────────────────────────────────

  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})
  const [expanded, setExpanded] = useState<ExpandedState>({})

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      rowSelection,
      expanded,
    },
    onRowSelectionChange: setRowSelection,
    onExpandedChange: setExpanded,
    getCoreRowModel: getCoreRowModel(),
    getGroupedRowModel: groupByField ? getGroupedRowModel() : undefined,
    getExpandedRowModel: groupByField ? getExpandedRowModel() : undefined,
    getRowId: (row) => row.id,
    enableRowSelection: true,
    enableMultiRowSelection: true,
    // Server-side pagination — don't let TanStack paginate client-side
    manualPagination: true,
    manualSorting: true,
    pageCount: totalPages,
  })

  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id])

  // ── Keyboard shortcuts ───────────────────────────────────────────────
  useListShortcuts({
    onNew: definition.create ? () => onNavigate ? onNavigate('form', undefined, 'create') : handleOpenCreate() : undefined,
    onRefresh: () => refetchData(),
    onSelectAll: () => table.toggleAllRowsSelected(true),
    onDeleteSelected: selectedIds.length > 0 ? () => setShowBulkDeleteConfirm(true) : undefined,
  })

  // ── Handlers ─────────────────────────────────────────────────────────

  const handleOpenCreate = useCallback(() => {
    fetchFormView()
    setFormState({})
    setShowCreateForm(true)
  }, [fetchFormView])

  const handleEdit = useCallback(async (record: any) => {
    await fetchFormView()
    setEditingRecord(record)
    setFormState({ ...record })
    setShowEditForm(true)
  }, [fetchFormView])

  const handleDelete = useCallback((record: any) => {
    setRecordToDelete(record)
    setShowDeleteConfirm(true)
  }, [])

  const confirmDelete = useCallback(async () => {
    if (!recordToDelete) return
    await deleteMutation.mutateAsync(recordToDelete.id)
    toast.success(t('base.msg.record_deleted'))
    setShowDeleteConfirm(false)
    setRecordToDelete(null)
  }, [recordToDelete, deleteMutation, t])

  const handleDuplicate = useCallback(async (record: any) => {
    await duplicateMutation.mutateAsync(record)
    toast.success(t('base.msg.record_duplicated'))
  }, [duplicateMutation, t])

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return
    await bulkDeleteMutation.mutateAsync(selectedIds)
    toast.success(t('base.msg.records_deleted', { count: String(selectedIds.length) }))
    setRowSelection({})
  }, [selectedIds, bulkDeleteMutation, t])

  const handleFormSubmit = useCallback(async (e: React.FormEvent, isEdit: boolean) => {
    e.preventDefault()
    const submitData: any = {}

    Object.entries(formDefinition.fields).forEach(([fieldName, fieldDef]: [string, any]) => {
      if (['id', 'created_at', 'updated_at', 'createdAt', 'updatedAt', 'created_by', 'updated_by', 'deleted_at', 'tenant_id'].includes(fieldName)) return
      const value = formState[fieldName]
      if (value !== undefined && value !== null && value !== '') {
        submitData[fieldName] = value
      } else if (fieldDef.type === 'boolean') {
        submitData[fieldName] = !!value
      }
    })

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({ id: editingRecord.id, data: submitData })
        toast.success(t('base.msg.record_updated'))
        setShowEditForm(false)
        setEditingRecord(null)
      } else {
        await createMutation.mutateAsync(submitData)
        toast.success(t('base.msg.record_created'))
        setShowCreateForm(false)
      }
    } catch (error: any) {
      toast.error(error.message || (isEdit ? t('base.msg.update_failed') : t('base.msg.create_failed')))
    }
  }, [formDefinition, formState, editingRecord, updateMutation, createMutation, t])

  const handleFieldChange = (fieldName: string, value: any) => {
    setFormState(prev => ({ ...prev, [fieldName]: value }))
  }

  // ── Export ───────────────────────────────────────────────────────────

  const handleExport = async (format: 'pdf' | 'xlsx' | 'csv') => {
    setExporting(true)
    try {
      const fields = Object.entries(definition.fields || {}).map(([field, def]: [string, any]) => ({
        field,
        label: def.string || field,
        format: def.type === 'integer' || def.type === 'decimal' || def.type === 'float' ? 'number' : 'string',
      }))

      const filters: Record<string, any> = {}
      if (searchParams?.search?.trim()) filters.search = searchParams.search.trim()
      if (searchParams?.domain && searchParams.domain.length > 0) filters.domain = searchParams.domain

      const modelName = modelToEndpoint(definition.model || '')
      const response = await fetch(`/api/v1/${modelName}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields,
          filters,
          format,
          ids: selectedIds.length > 0 ? selectedIds : undefined,
        }),
      })

      if (!response.ok) throw new Error(`Export failed: ${response.statusText}`)

      const blob = await response.blob()
      const ext = format === 'xlsx' ? 'xlsx' : format === 'csv' ? 'csv' : 'pdf'
      const filename = `${definition.name || 'export'}_${new Date().toISOString().split('T')[0]}.${ext}`
      saveAs(blob, filename)
      toast.success(t('base.msg.export_success', { format: format.toUpperCase() }))
    } catch (error: any) {
      toast.error(error.message || t('base.msg.export_failed'))
    } finally {
      setExporting(false)
    }
  }

  // ── Form Rendering ───────────────────────────────────────────────────

  const SYSTEM_FIELDS = ['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId']

  const renderSingleField = (fieldName: string) => {
    const fieldDef = formDefinition?.fields?.[fieldName]
    if (!fieldDef) return null
    if (SYSTEM_FIELDS.includes(fieldName)) return null
    if (fieldDef.widget === 'chatter') return null

    return renderFieldShared({
      fieldName,
      fieldDef,
      value: formState[fieldName],
      onChange: (val: any) => handleFieldChange(fieldName, val),
      token,
      formData: formState,
      parentId: editingRecord?.id,
      onTotalsChange: fieldDef.totals ? (totals: Record<string, any>) => {
        setFormState(prev => ({ ...prev, ...totals }))
      } : undefined,
    })
  }

  const renderGroup = (group: any, index: number) => {
    const cols = group.columns || 2
    return (
      <div key={group.string || `group-${index}`}>
        {group.string && (
          <>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">{t(group.string)}</h3>
            <Separator className="mb-4" />
          </>
        )}
        <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-x-6 gap-y-4 mb-4`}>
          {group.fields.map((fieldName: string) => renderSingleField(fieldName))}
        </div>
      </div>
    )
  }

  const renderFormFields = () => {
    if (!formDefinition) return null

    const layout = formDefinition.layout
    if (layout) {
      const headerGroups = layout.header || []
      const tabs = layout.tabs || []
      const footerGroups = layout.footer || []

      return (
        <div className="space-y-4 max-h-[65vh] overflow-y-auto px-1">
          {headerGroups.length > 0 && headerGroups.map((g: any, i: number) => renderGroup(g, i))}
          {tabs.length > 0 && (
            <Tabs defaultValue={tabs[0]?.name ?? ''} className="w-full">
              <TabsList className="mb-4">
                {tabs.map((tab: any) => (
                  <TabsTrigger key={tab.name} value={tab.name}>{t(tab.name)}</TabsTrigger>
                ))}
              </TabsList>
              {tabs.map((tab: any) => (
                <TabsContent key={tab.name} value={tab.name}>
                  {tab.groups.map((g: any, i: number) => renderGroup(g, i))}
                </TabsContent>
              ))}
            </Tabs>
          )}
          {footerGroups.length > 0 && footerGroups.map((g: any, i: number) => renderGroup(g, i))}
        </div>
      )
    }

    return (
      <div className="space-y-4 max-h-[65vh] overflow-y-auto px-1">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(formDefinition.fields)
            .filter((fn) => !SYSTEM_FIELDS.includes(fn))
            .map((fn) => renderSingleField(fn))}
        </div>
      </div>
    )
  }

  // ── Table Rendering ──────────────────────────────────────────────────

  const renderTableBody = () => {
    if (loading) {
      return Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell style={{ width: 50 }}><Skeleton className="h-4 w-4" /></TableCell>
          {visibleColumns.map((col) => (
            <TableCell key={col.key} style={{ width: col.width }}><Skeleton className="h-4 w-24" /></TableCell>
          ))}
          {hasActions && (
            <TableCell style={{ width: 80 }}><Skeleton className="h-4 w-20" /></TableCell>
          )}
        </TableRow>
      ))
    }

    if (data.length === 0) {
      // Empty state stays *inside* the table so the column headers
      // remain visible (the user can still see what shape the table
      // would have, and the layout doesn't jump on first data load).
      // Detect "filtered out" vs "truly empty" so the message and
      // action match: an active search/filter offers Clear Filters,
      // otherwise we offer Create.
      const hasActiveFilter =
        !!searchParams?.search?.trim() ||
        (Array.isArray(searchParams?.domain) && searchParams!.domain!.length > 0)
      return (
        <TableRow>
          <TableCell
            colSpan={visibleColumns.length + 1 + (hasActions ? 1 : 0)}
            className="p-0"
          >
            <EmptyState
              type={hasActiveFilter ? 'no_filter' : 'no_data'}
              className="py-12"
              action={!hasActiveFilter && definition.create ? {
                label: t('base.action.create'),
                onClick: () => onNavigate ? onNavigate('form', undefined, 'create') : handleOpenCreate(),
                icon: <Plus className="h-4 w-4" />,
              } : undefined}
            />
          </TableCell>
        </TableRow>
      )
    }

    // Group-by rendering (manual client-side grouping on server data)
    if (groupByField) {
      const groups = groupDataBy(data, groupByField, fieldDefs[groupByField])
      return groups.map(group => (
        <React.Fragment key={group.key}>
          <TableRow
            className="bg-muted/40 hover:bg-muted/60 cursor-pointer"
            onClick={() => setExpanded(prev => {
              const next = typeof prev === 'boolean' ? {} : { ...prev }
              if (next[group.key]) delete next[group.key]
              else next[group.key] = true
              return next
            })}
          >
            <TableCell
              colSpan={visibleColumns.length + 1 + (hasActions ? 1 : 0)}
              className="py-1.5"
            >
              <div className="flex items-center gap-2">
                {(typeof expanded === 'object' && expanded[group.key])
                  ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                }
                <span className="text-xs font-semibold">{group.label}</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {group.count}
                </Badge>
              </div>
            </TableCell>
          </TableRow>
          {(typeof expanded === 'boolean' ? !expanded : !expanded[group.key]) &&
            group.items.map((item: any) => renderDataRow(item))}
        </React.Fragment>
      ))
    }

    // Normal rendering via TanStack Table rows
    return table.getRowModel().rows.map((row) => renderTanStackRow(row))
  }

  const renderDataRow = (item: any) => (
    <TableRow
      key={item.id}
      data-state={rowSelection[item.id] ? 'selected' : undefined}
      className={onNavigate ? 'cursor-pointer hover:bg-muted/50' : ''}
      onClick={() => onNavigate?.('form', item.id, 'view')}
    >
      <TableCell onClick={(e) => e.stopPropagation()} style={{ width: 50 }}>
        <Checkbox
          checked={!!rowSelection[item.id]}
          onCheckedChange={(checked) => {
            setRowSelection(prev => ({ ...prev, [item.id]: !!checked }))
          }}
        />
      </TableCell>
      {visibleColumns.map((col) => (
        <TableCell
          key={col.key}
          className="overflow-hidden text-ellipsis whitespace-nowrap"
          style={{ width: col.width, maxWidth: col.width }}
        >
          {renderFieldValue(item, col.key, fieldDefs[col.key])}
        </TableCell>
      ))}
      {hasActions && (
        <TableCell style={{ width: 80 }}>
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <RecordActions
              record={item}
              actions={boundActions}
              onExecute={executeAction}
              isLoading={isActionLoading}
            />
            {(definition.edit || definition.delete) && (
              <ActionButtons
                record={item}
                onOpen={onNavigate ? (record: any) => onNavigate('form', record.id, 'view') : undefined}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onDuplicate={handleDuplicate}
                showOpen={!!onNavigate}
                showEdit={definition.edit !== false}
                showDelete={definition.delete !== false}
                showDuplicate={true}
              />
            )}
          </div>
        </TableCell>
      )}
    </TableRow>
  )

  const renderTanStackRow = (row: Row<any>) => (
    <TableRow
      key={row.id}
      data-state={row.getIsSelected() ? 'selected' : undefined}
      className={onNavigate ? 'cursor-pointer hover:bg-muted/50' : ''}
      onClick={() => onNavigate?.('form', row.original.id, 'view')}
    >
      {row.getVisibleCells().map((cell) => {
        const colId = cell.column.id
        const colConfig = visibleColumns.find(c => c.key === colId)
        return (
          <TableCell
            key={cell.id}
            className="overflow-hidden text-ellipsis whitespace-nowrap"
            style={{
              width: colId === '_select' ? 50 : colId === '_actions' ? 80 : colConfig?.width ?? 150,
              maxWidth: colId === '_select' ? 50 : colId === '_actions' ? 80 : colConfig?.width ?? 150,
            }}
            onClick={colId === '_select' || colId === '_actions' ? (e) => e.stopPropagation() : undefined}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        )
      })}
    </TableRow>
  )

  // ── Render ───────────────────────────────────────────────────────────

  return (
    <div className="space-y-4" data-studio-id={`view:${definition.id || 'list'}`} data-studio-type="view" data-view-id={definition.id} data-view-type="list" data-model={definition.model} data-studio-config={JSON.stringify({ name: definition.name, search: definition.search, create: definition.create, edit: definition.edit, delete: definition.delete })}>
      {/* Bulk Actions Bar — floating at bottom when records selected */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <BulkActionsBar
            selectedCount={selectedIds.length}
            selectedIds={selectedIds}
            model={definition.model}
            token={token}
            onClearSelection={() => setRowSelection({})}
            onRefresh={() => refetchData()}
            onExport={definition.export ? handleExport : undefined}
            serverActions={serverActions}
            onExecuteServerAction={(method, ids) => executeServerAction(method, ids)}
          />
        </div>
      )}

      {/* Toolbar: Sort + Group + Actions + Pagination */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <div className="flex items-center gap-2 flex-wrap">
          <SortBuilder
            fields={fieldDefs}
            value={sortRules}
            onChange={(rules) => { setSortRules(rules); setPage(1) }}
          />
          <GroupBySelector
            fields={fieldDefs}
            value={groupByField}
            onChange={setGroupByField}
          />
          {/* Header actions — resolved from unified header.actions config */}
          {(() => {
            const rawActions: (string | any)[] =
              definition.header?.actions
              || definition.serverActions
              || definition.toolbar?.actions
              || definition.actions
              || []

            const allActions: ToolbarAction[] = rawActions
              .map((item: string | any) => {
                if (typeof item === 'string') {
                  const action = serverActions[item]
                  if (!action) return null
                  const conditions: any[] = []
                  if (action.states?.length) {
                    conditions.push([action.stateField || 'status', 'in', action.states])
                  }
                  if (action.domain && Array.isArray(action.domain)) {
                    conditions.push(...action.domain)
                  }
                  return {
                    id: `server_${item}`, name: action.label, type: 'object' as const,
                    method: item, icon: action.icon, confirm: action.confirm, primary: true,
                    domain: conditions.length ? conditions : undefined,
                  }
                }
                return item
              })
              .filter(Boolean)
            if (allActions.length === 0) return null
            return (
              <ActionToolbar
                actions={allActions}
                record={selectedIds.length === 1 ? data.find((r: any) => r.id === selectedIds[0]) : undefined}
                onAction={(action: ToolbarAction) => {
                  if (action.type === 'object' && action.method) {
                    if (action.id?.startsWith('server_')) {
                      executeServerAction(action.method, selectedIds)
                    } else {
                      const modelName = modelToEndpoint(definition.model || '')
                      fetch(`/api/v1/${modelName}/action/${action.method}`, {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ids: selectedIds }),
                      })
                        .then((r) => r.json())
                        .then(() => refetchData())
                        .catch(() => {})
                    }
                  }
                }}
              />
            )
          })()}
          {definition.import === true && (
            <Button variant="outline" size="sm" onClick={() => setShowImport(true)}>
              <Upload className="h-4 w-4" />
              {t('base.action.import')}
            </Button>
          )}
          {definition.export === true && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={exporting}>
                  {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {t('base.action.export')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport('pdf')}>
                  <FileText className="h-4 w-4 me-2" /> PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('xlsx')}>
                  <FileSpreadsheet className="h-4 w-4 me-2" /> Excel
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('csv')}>
                  <FileDown className="h-4 w-4 me-2" /> CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {definition.create && (
            <Button onClick={() => onNavigate ? onNavigate('form', undefined, 'create') : handleOpenCreate()}>
              <Plus className="h-4 w-4" />
              {t('base.action.create')}
            </Button>
          )}
          <ColumnToggle columns={colConfigs} onToggle={toggleColumn} onReset={resetWidths} />
          <DataPagination
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </div>
      </div>

      {/* Table — responsive horizontal scroll wrapper */}
      <div className="rounded-md border bg-card overflow-x-auto">
        <table className="w-full caption-bottom text-sm" style={{ tableLayout: 'fixed', minWidth: visibleColumns.reduce((s, c) => s + c.width, 0) + 50 + (hasActions ? 80 : 0) }}>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const colConfig = visibleColumns.find(c => c.key === header.id)
                  const width = header.id === '_select' ? 50 : header.id === '_actions' ? 80 : colConfig?.width ?? 150
                  return (
                    <TableHead
                      key={header.id}
                      className="relative select-none overflow-hidden text-ellipsis whitespace-nowrap"
                      style={{ width, minWidth: colConfig?.minWidth, maxWidth: width }}
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                      {/* Resize handle for data columns */}
                      {header.id !== '_select' && header.id !== '_actions' && (
                        <div
                          className="absolute top-0 end-0 h-full w-3 cursor-col-resize group/resize after:absolute after:top-0 after:end-0 after:h-full after:w-px after:bg-border hover:after:w-0.5 hover:after:bg-primary/50 active:after:bg-primary"
                          onMouseDown={(e) => onResizeStart(header.id, e)}
                        />
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {renderTableBody()}
          </TableBody>
        </table>
      </div>

      {/* Create Form Dialog */}
      <Dialog open={showCreateForm} onOpenChange={setShowCreateForm}>
        <DialogContent
          className={formDefinition?.layout ? 'sm:max-w-3xl' : 'sm:max-w-2xl'}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{t('base.dialog.create_new', { name: t(formDefinition?.name || '') })}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleFormSubmit(e, false)}>
            {renderFormFields()}
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                {t('base.action.cancel')}
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>{t('base.action.create')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Form Dialog */}
      <Dialog open={showEditForm} onOpenChange={(open) => {
        setShowEditForm(open)
        if (!open) setEditingRecord(null)
      }}>
        <DialogContent
          className={formDefinition?.layout ? 'sm:max-w-3xl' : 'sm:max-w-2xl'}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{t('base.dialog.edit', { name: t(formDefinition?.name || '') })}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleFormSubmit(e, true)}>
            {renderFormFields()}
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => {
                setShowEditForm(false)
                setEditingRecord(null)
              }}>
                {t('base.action.cancel')}
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>{t('base.action.update')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('base.dialog.delete_title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.msg.confirm_delete')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setShowDeleteConfirm(false)
              setRecordToDelete(null)
            }}>
              {t('base.action.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('base.action.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Delete Confirmation */}
      <AlertDialog open={showBulkDeleteConfirm} onOpenChange={setShowBulkDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('base.dialog.delete_bulk_title', { count: String(selectedIds.length) })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.msg.confirm_bulk_delete', { count: String(selectedIds.length) })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('base.action.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                handleBulkDelete()
                setShowBulkDeleteConfirm(false)
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('base.action.delete_all')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Import Sheet */}
      <Sheet open={showImport} onOpenChange={setShowImport}>
        <SheetContent side="right" className="w-[600px] sm:w-[700px] sm:max-w-[700px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t('base.action.import')} — {definition.name}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ImportView
              model={definition.model}
              token={token}
              onComplete={() => refetchData()}
              onClose={() => setShowImport(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
