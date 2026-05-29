import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Plus, Columns3, LayoutGrid, List, Inbox } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { useRecordActions } from '@/hooks/useRecordActions'
import { renderField as renderFieldShared } from '../fields'
import { KanbanPipeline, type KanbanCard, type KanbanColumn } from './KanbanPipeline'
import { KanbanGrid } from './KanbanGrid'
import { KanbanBoard } from './KanbanBoard'
import type { KanbanDisplayMode } from '@/types/view.types'
import { useModelSearch, useViewDefinition } from '@/hooks/useModelQuery'
import { useCreateRecord } from '@/hooks/useModelMutations'

interface KanbanViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
  searchParams?: import('@/lib/searchApi').SearchParams
}

const SYSTEM_FIELDS = ['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId']

const MODE_ICONS: Record<KanbanDisplayMode, React.ElementType> = {
  pipeline: Columns3,
  grid: LayoutGrid,
  board: List,
}

const MODE_LABELS: Record<KanbanDisplayMode, string> = {
  pipeline: 'base.kanban.pipeline',
  grid: 'base.kanban.grid',
  board: 'base.kanban.board',
}

export const KanbanView: React.FC<KanbanViewProps> = ({ definition, token, onNavigate, searchParams }) => {
  const { t } = useTranslation()

  // Display mode
  const [displayMode, setDisplayMode] = useState<KanbanDisplayMode>(
    definition.kanbanMode || 'pipeline'
  )

  // Data via react-query
  const { data: queryResult, isLoading: queryLoading, refetch: refetchData } = useModelSearch({
    model: definition.model,
    token,
    searchParams: { ...searchParams, limit: 500 },
    limit: 500,
  })
  const rawData: KanbanCard[] = useMemo(() => queryResult?.data || [], [queryResult])

  // Columns state (derived from data)
  const [columns, setColumns] = useState<KanbanColumn[]>([])
  const [allCards, setAllCards] = useState<KanbanCard[]>([])
  const [loading, setLoading] = useState(true)

  // Create dialog
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [formState, setFormState] = useState<Record<string, any>>({})

  // Form view definition for create dialog
  const { data: fetchedFormDef } = useViewDefinition({
    model: definition.model,
    type: 'form',
    token,
    enabled: showCreateDialog,
  })
  const formDefinition = fetchedFormDef || definition

  // Create mutation
  const createMutation = useCreateRecord({ model: definition.model, token })

  // Relation cache
  const [relationCache, setRelationCache] = useState<Record<string, Record<string, string>>>({})

  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'kanban', token, () => fetchData()
  )

  const groupByField = definition.groupBy || 'status'
  const groupByFieldDef = definition.fields?.[groupByField]
  const isMany2One = groupByFieldDef?.type === 'many2one' || groupByFieldDef?.type === 'relation'
  const titleField = definition.titleField || Object.keys(definition.fields || {})[0] || 'name'
  const cardFields: string[] = definition.cardFields || Object.keys(definition.fields || {}).filter(f => f !== titleField && f !== groupByField).slice(0, 4)
  const aggregateField: string | undefined = definition.aggregateField

  // Process data when query result changes
  useEffect(() => {
    if (queryLoading) {
      setLoading(true)
      return
    }

    const processData = async () => {
      setLoading(true)

      let columnRecords: any[] | null = null
      if (isMany2One && groupByFieldDef?.relation) {
        try {
          const colResp = await fetch(
            `/api/data/${groupByFieldDef.relation}?limit=100&orderBy=sequence,name`,
            { headers: { 'Authorization': `Bearer ${token}` } }
          )
          if (colResp.ok) {
            const colResult = await colResp.json()
            columnRecords = colResult.data || []
          }
        } catch {
          // Fall back to deriving from data
        }
      }

      setAllCards(rawData)
      organizeDataIntoColumns(rawData, columnRecords)
      await resolveRelationDisplayNames(rawData)
      setLoading(false)
    }

    processData()
  }, [rawData, queryLoading])

  const resolveRelationDisplayNames = useCallback(async (data: any[]) => {
    const fields = definition.fields || {}
    const relationsToResolve: Record<string, Set<string>> = {}

    for (const fieldName of [...cardFields, titleField, groupByField]) {
      const fieldDef = fields[fieldName]
      if (fieldDef?.type === 'many2one' && fieldDef.relation) {
        if (!relationsToResolve[fieldName]) {
          relationsToResolve[fieldName] = new Set()
        }
        for (const item of data) {
          if (item[fieldName]) relationsToResolve[fieldName].add(item[fieldName])
        }
      }
    }

    const newCache: Record<string, Record<string, string>> = { ...relationCache }

    for (const [fieldName, ids] of Object.entries(relationsToResolve)) {
      if (ids.size === 0) continue
      const fieldDef = fields[fieldName]
      const relation = fieldDef.relation
      try {
        const resp = await fetch(`/api/data/${relation}?limit=1000`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        if (resp.ok) {
          const result = await resp.json()
          const cache: Record<string, string> = {}
          for (const record of (result.data || [])) {
            cache[record.id] = record.name || record.code || record.title || record.id
          }
          newCache[fieldName] = cache
        }
      } catch {
        // Silently skip
      }
    }

    setRelationCache(newCache)
  }, [cardFields, titleField, groupByField, definition.fields, token])

  const fetchData = () => refetchData()

  const organizeDataIntoColumns = (data: KanbanCard[], columnRecords: any[] | null) => {
    const columnMap = new Map<string, KanbanColumn>()

    if (isMany2One && columnRecords) {
      for (const record of columnRecords) {
        columnMap.set(record.id, {
          id: record.id,
          title: record.name || record.code || record.title || t('base.field.unnamed'),
          cards: [],
          color: record.color,
          sequence: record.sequence,
        })
      }
      columnMap.set('__unassigned__', {
        id: '__unassigned__',
        title: t('base.kanban.unassigned'),
        cards: [],
        sequence: 9999,
      })
    } else if (groupByFieldDef?.selection) {
      groupByFieldDef.selection.forEach((option: any[]) => {
        columnMap.set(option[0], {
          id: option[0],
          title: t(option[1]),
          cards: [],
        })
      })
    } else {
      setColumns([{ id: 'all', title: t('base.kanban.all_items'), cards: data }])
      return
    }

    for (const item of data) {
      const columnId = item[groupByField]
      if (columnId && columnMap.has(columnId)) {
        columnMap.get(columnId)!.cards.push(item)
      } else if (isMany2One) {
        columnMap.get('__unassigned__')?.cards.push(item)
      }
    }

    const unassigned = columnMap.get('__unassigned__')
    if (unassigned && unassigned.cards.length === 0) {
      columnMap.delete('__unassigned__')
    }

    const cols = Array.from(columnMap.values())
    cols.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    setColumns(cols)
  }

  // -- Create dialog --
  const openCreateDialog = (columnId?: string) => {
    const targetColumn = columnId || columns.find(c => c.id !== '__unassigned__')?.id
    const initialState: Record<string, any> = {}
    if (targetColumn && targetColumn !== '__unassigned__') {
      initialState[groupByField] = targetColumn
    }
    setFormState(initialState)
    setShowCreateDialog(true)
  }

  const handleFieldChange = (fieldName: string, value: any) => {
    setFormState(prev => ({ ...prev, [fieldName]: value }))
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const submitData: any = {}

    if (formDefinition?.fields) {
      Object.entries(formDefinition.fields).forEach(([fieldName, fieldDef]: [string, any]) => {
        if (SYSTEM_FIELDS.includes(fieldName)) return
        if (fieldDef.widget === 'chatter') return
        const value = formState[fieldName]
        if (value !== undefined && value !== null && value !== '') {
          submitData[fieldName] = value
        } else if (fieldDef.type === 'boolean') {
          submitData[fieldName] = !!value
        }
      })
    }

    try {
      await createMutation.mutateAsync(submitData)
      toast.success(t('base.msg.record_created'))
      setShowCreateDialog(false)
      setFormState({})
    } catch {
      // mutation hook shows toast on error
    }
  }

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
    })
  }

  const renderGroup = (group: any, index: number) => {
    const cols = group.columns || 2
    return (
      <div key={group.string || `group-${index}`}>
        {group.string && (
          <>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">{group.string}</h3>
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
      const footerGroups = (layout.footer || []).filter((g: any) => !g.fields?.includes('chatter'))

      return (
        <div className="space-y-4 max-h-[60vh] overflow-y-auto px-1">
          {headerGroups.length > 0 && headerGroups.map((g: any, i: number) => renderGroup(g, i))}
          {tabs.length > 0 && (
            <Tabs defaultValue={tabs[0]?.name ?? ''} className="w-full">
              <TabsList className="mb-4">
                {tabs.map((tab: any) => (
                  <TabsTrigger key={tab.name} value={tab.name}>{tab.name}</TabsTrigger>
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
      <div className="space-y-4 max-h-[60vh] overflow-y-auto px-1">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(formDefinition.fields)
            .filter(fn => !SYSTEM_FIELDS.includes(fn) && formDefinition.fields[fn]?.widget !== 'chatter')
            .map(fn => renderSingleField(fn))}
        </div>
      </div>
    )
  }

  // -- Mode switcher --
  const modes: KanbanDisplayMode[] = ['pipeline', 'grid', 'board']

  // True when we have no data AND no meaningful columns (no relation
  // records, no selection options). In that case the fallback path in
  // organizeDataIntoColumns produces a single lonely "All Items" column
  // — much better to show a proper centered empty state instead.
  const totalCards = allCards.length
  const isEmpty = !loading && totalCards === 0

  return (
    <div className="flex flex-col h-full max-w-full overflow-hidden">
      {/* Toolbar — kept compact: mode switcher on the left, create on
       *  the right. `py-2` (not pb-3) so the row hugs the search bar
       *  above it rather than leaving a visible gap. */}
      <div className="flex items-center justify-between gap-2 py-2 shrink-0">
        {/* Mode switcher */}
        <TooltipProvider delayDuration={300}>
          <div className="inline-flex items-center rounded-lg border bg-muted/30 p-0.5">
            {modes.map(mode => {
              const Icon = MODE_ICONS[mode]
              const isActive = displayMode === mode
              return (
                <Tooltip key={mode}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        'inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-sm transition-colors',
                        isActive
                          ? 'bg-background shadow-sm text-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                      onClick={() => setDisplayMode(mode)}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{t(MODE_LABELS[mode])}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        </TooltipProvider>

        {/* Create button */}
        {definition.create && (
          <Button onClick={() => openCreateDialog()}>
            <Plus className="h-4 w-4" />
            {t('base.action.create')}
          </Button>
        )}
      </div>

      {/* Empty state — centered icon + message + optional create CTA.
       *  Replaces the lonely 288px "All Items" column that the fallback
       *  branch in organizeDataIntoColumns would otherwise render on an
       *  empty dataset. Fills the available height so it doesn't sit at
       *  the top with a huge void below. */}
      {isEmpty && (
        <div className="flex flex-1 min-h-0 items-center justify-center">
          <div className="flex flex-col items-center text-center gap-3 max-w-sm px-6">
            <div className="rounded-full bg-muted/40 p-4">
              <Inbox className="h-8 w-8 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium">{t('base.kanban.no_items')}</p>
              <p className="text-sm text-muted-foreground">
                {definition.create
                  ? t('base.kanban.empty_hint_create')
                  : t('base.kanban.empty_hint')}
              </p>
            </div>
            {definition.create && (
              <Button onClick={() => openCreateDialog()} className="mt-2">
                <Plus className="h-4 w-4" />
                {t('base.action.create')}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="flex gap-4 overflow-x-auto flex-1 min-h-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex-shrink-0 w-72 space-y-3">
              <Skeleton className="h-10 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* Content by mode — skipped entirely when empty so the lonely
       *  fallback column never renders. */}
      {!loading && !isEmpty && displayMode === 'pipeline' && (
        <KanbanPipeline
          definition={definition}
          token={token}
          columns={columns}
          setColumns={setColumns}
          relationCache={relationCache}
          titleField={titleField}
          cardFields={cardFields}
          groupByField={groupByField}
          aggregateField={aggregateField}
          onNavigate={onNavigate}
          onCreateInColumn={(colId) => openCreateDialog(colId)}
          onRefresh={fetchData}
          boundActions={boundActions}
          executeAction={executeAction}
          isActionLoading={isActionLoading}
        />
      )}

      {!loading && !isEmpty && displayMode === 'grid' && (
        <KanbanGrid
          definition={definition}
          allCards={allCards}
          relationCache={relationCache}
          titleField={titleField}
          cardFields={cardFields}
          groupByField={groupByField}
          onNavigate={onNavigate}
          boundActions={boundActions}
          executeAction={executeAction}
          isActionLoading={isActionLoading}
        />
      )}

      {!loading && !isEmpty && displayMode === 'board' && (
        <KanbanBoard
          definition={definition}
          columns={columns}
          relationCache={relationCache}
          titleField={titleField}
          cardFields={cardFields}
          groupByField={groupByField}
          aggregateField={aggregateField}
          onNavigate={onNavigate}
          boundActions={boundActions}
          executeAction={executeAction}
          isActionLoading={isActionLoading}
        />
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent
          className={formDefinition?.layout ? 'sm:max-w-3xl' : 'sm:max-w-2xl'}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{t('base.dialog.create_new', { name: formDefinition?.name || '' })}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit}>
            {renderFormFields()}
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                {t('base.action.cancel')}
              </Button>
              <Button type="submit">{t('base.action.create')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
