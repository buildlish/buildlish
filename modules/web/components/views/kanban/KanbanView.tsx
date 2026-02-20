import React, { useState, useEffect, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { Input } from '@/components/ui/input'
import { Plus, Search, GripVertical } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { useRecordActions } from '@/hooks/useRecordActions'
import { RecordActions } from '../shared/RecordActions'
import {
  StringField,
  EmailField,
  PasswordField,
  BooleanField,
  SelectionField,
  TextField,
  NumberField,
  DateField,
  Many2OneField,
  PhoneField,
  UrlField,
  ColorField,
  SlugField,
  HtmlField,
  TimeField,
  MoneyField,
  JsonField,
  FileField,
  UuidField,
} from '../fields'

interface KanbanViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
}

interface KanbanCard {
  id: string
  [key: string]: any
}

interface KanbanColumn {
  id: string
  title: string
  cards: KanbanCard[]
  color?: string
  sequence?: number
}

const SYSTEM_FIELDS = ['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId']

export const KanbanView: React.FC<KanbanViewProps> = ({ definition, token, onNavigate }) => {
  const [columns, setColumns] = useState<KanbanColumn[]>([])
  const [loading, setLoading] = useState(true)
  const [draggedCard, setDraggedCard] = useState<KanbanCard | null>(null)
  const [draggedFromColumn, setDraggedFromColumn] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  // Create dialog state
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [formDefinition, setFormDefinition] = useState<any>(null)
  const [formState, setFormState] = useState<Record<string, any>>({})

  // Cache for many2one display values
  const [relationCache, setRelationCache] = useState<Record<string, Record<string, string>>>({})

  const { t } = useTranslation()

  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'kanban', token, () => fetchData()
  )

  const groupByField = definition.groupBy || 'status'
  const groupByFieldDef = definition.fields?.[groupByField]
  const isMany2One = groupByFieldDef?.type === 'many2one' || groupByFieldDef?.type === 'relation'
  const titleField = definition.titleField || Object.keys(definition.fields || {})[0] || 'name'
  const cardFields: string[] = definition.cardFields || Object.keys(definition.fields || {}).filter(f => f !== titleField && f !== groupByField).slice(0, 4)
  const aggregateField: string | undefined = definition.aggregateField

  useEffect(() => {
    fetchData()
  }, [])

  // Resolve many2one display names for card fields
  const resolveRelationDisplayNames = useCallback(async (data: any[]) => {
    const fields = definition.fields || {}
    const relationsToResolve: Record<string, Set<string>> = {}

    // Collect all many2one field values that need resolution
    for (const fieldName of [...cardFields, titleField]) {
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
  }, [cardFields, titleField, definition.fields, token])

  const fetchData = async () => {
    try {
      setLoading(true)

      // If groupBy is many2one, fetch column data from the relation table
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

      const response = await fetch(
        `/api/data/${definition.model}?limit=500`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      if (response.ok) {
        const result = await response.json()
        const data = result.data || []
        organizeDataIntoColumns(data, columnRecords)
        await resolveRelationDisplayNames(data)
      }
    } catch (error) {
      console.error('Error fetching kanban data:', error)
    } finally {
      setLoading(false)
    }
  }

  const organizeDataIntoColumns = (data: any[], columnRecords: any[] | null) => {
    const columnMap = new Map<string, KanbanColumn>()

    if (isMany2One && columnRecords) {
      // many2one: columns come from the related table records
      for (const record of columnRecords) {
        columnMap.set(record.id, {
          id: record.id,
          title: record.name || record.code || record.title || 'Unnamed',
          cards: [],
          color: record.color,
          sequence: record.sequence,
        })
      }
      // Add an "Unassigned" column for records without a value
      columnMap.set('__unassigned__', {
        id: '__unassigned__',
        title: t('base.kanban.unassigned'),
        cards: [],
        sequence: 9999,
      })
    } else if (groupByFieldDef?.selection) {
      // selection: columns come from field selection options
      groupByFieldDef.selection.forEach((option: any[]) => {
        columnMap.set(option[0], {
          id: option[0],
          title: option[1],
          cards: [],
        })
      })
    } else {
      // Fallback: single column
      setColumns([{ id: 'all', title: t('base.kanban.all_items'), cards: data }])
      return
    }

    // Distribute data into columns
    for (const item of data) {
      const columnId = item[groupByField]
      if (columnId && columnMap.has(columnId)) {
        columnMap.get(columnId)!.cards.push(item)
      } else if (isMany2One) {
        columnMap.get('__unassigned__')?.cards.push(item)
      }
    }

    // Remove empty unassigned column
    const unassigned = columnMap.get('__unassigned__')
    if (unassigned && unassigned.cards.length === 0) {
      columnMap.delete('__unassigned__')
    }

    // Sort columns by sequence if available
    const cols = Array.from(columnMap.values())
    cols.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    setColumns(cols)
  }

  // -- Drag & Drop --
  const [isDragging, setIsDragging] = useState(false)

  const handleDragStart = (e: React.DragEvent, card: KanbanCard, columnId: string) => {
    setDraggedCard(card)
    setDraggedFromColumn(columnId)
    setIsDragging(true)
    e.dataTransfer.setData('text/plain', card.id)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, columnId: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverColumn !== columnId) {
      setDragOverColumn(columnId)
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    // Only clear if leaving the column element itself, not its children
    const rect = e.currentTarget.getBoundingClientRect()
    const { clientX, clientY } = e
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      setDragOverColumn(null)
    }
  }

  const handleDrop = async (e: React.DragEvent, targetColumnId: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverColumn(null)

    if (!draggedCard || !draggedFromColumn || draggedFromColumn === targetColumnId) {
      setDraggedCard(null)
      setDraggedFromColumn(null)
      setIsDragging(false)
      return
    }

    const movedCard = draggedCard
    const fromColumn = draggedFromColumn

    // Clear drag state immediately
    setDraggedCard(null)
    setDraggedFromColumn(null)
    setIsDragging(false)

    // Optimistic update
    const newColumns = columns.map(column => {
      if (column.id === fromColumn) {
        return { ...column, cards: column.cards.filter(card => card.id !== movedCard.id) }
      }
      if (column.id === targetColumnId) {
        const updatedCard = { ...movedCard, [groupByField]: targetColumnId === '__unassigned__' ? null : targetColumnId }
        return { ...column, cards: [...column.cards, updatedCard] }
      }
      return column
    })
    setColumns(newColumns)

    // Persist to server
    try {
      const updateValue = targetColumnId === '__unassigned__' ? null : targetColumnId
      const resp = await fetch(`/api/data/${definition.model}/${movedCard.id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ [groupByField]: updateValue }),
      })
      if (!resp.ok) {
        toast.error(t('base.msg.update_failed'))
        fetchData() // Revert on failure
      } else {
        toast.success(t('base.kanban.record_moved'))
      }
    } catch {
      toast.error(t('base.msg.update_failed'))
      fetchData()
    }
  }

  const handleDragEnd = () => {
    setDraggedCard(null)
    setDraggedFromColumn(null)
    setDragOverColumn(null)
    // Delay clearing isDragging so click handler can check it
    setTimeout(() => setIsDragging(false), 100)
  }

  // -- Field rendering --
  const resolveFieldValue = (card: KanbanCard, fieldName: string, fieldDef: any): React.ReactNode => {
    const value = card[fieldName]
    if (value === null || value === undefined || value === '') return null

    switch (fieldDef.type) {
      case 'datetime': case 'timestamptz': case 'timestamp':
        return new Date(value).toLocaleDateString()
      case 'date':
        return new Date(value).toLocaleDateString()
      case 'boolean':
        return value ? 'Yes' : 'No'
      case 'decimal': case 'numeric': case 'float': case 'double': case 'money': {
        const num = parseFloat(value)
        if (isNaN(num)) return value
        return num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
      }
      case 'integer': case 'number':
        return Number(value).toLocaleString()
      case 'selection': case 'enum': {
        const option = fieldDef.selection?.find((s: any[]) => s[0] === value)
        const label = option?.[1] || value
        if (fieldDef.widget === 'badge') {
          return <Badge variant="secondary" className="text-xs">{label}</Badge>
        }
        return label
      }
      case 'many2one': case 'relation': {
        // Use cached display name
        const cache = relationCache[fieldName]
        if (cache && cache[value]) return cache[value]
        return value
      }
      default:
        return String(value)
    }
  }

  // -- Card component --
  const renderCard = (card: KanbanCard, columnId: string) => {
    const titleDef = definition.fields?.[titleField]
    const titleValue = titleDef
      ? resolveFieldValue(card, titleField, titleDef)
      : card[titleField] || card.name || 'Untitled'

    // Filter cards by search
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchesSearch = [titleField, ...cardFields].some(f => {
        const v = card[f]
        return v && String(v).toLowerCase().includes(term)
      })
      if (!matchesSearch) return null
    }

    const cardIsDragging = draggedCard?.id === card.id

    return (
      <Card
        key={card.id}
        draggable
        onDragStart={(e) => handleDragStart(e, card, columnId)}
        onDragEnd={handleDragEnd}
        onClick={() => {
          if (!isDragging) onNavigate?.('form', card.id, 'view')
        }}
        className={cn(
          'mb-3 transition-all cursor-grab active:cursor-grabbing',
          cardIsDragging ? 'opacity-50 scale-95' : 'hover:shadow-md'
        )}
      >
        <CardContent className="p-3">
          {/* Card title */}
          <div className="flex items-start gap-2 mb-1">
            <GripVertical className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0 opacity-40" />
            <span className="text-sm font-semibold leading-tight flex-1">{titleValue}</span>
          </div>

          {/* Card fields */}
          <div className="ms-6 space-y-1">
            {cardFields.map((fieldName: string) => {
              const fieldDef = definition.fields?.[fieldName]
              if (!fieldDef) return null

              const value = resolveFieldValue(card, fieldName, fieldDef)
              if (!value) return null

              return (
                <div key={fieldName} className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground shrink-0">{fieldDef.string}:</span>
                  <span className="text-xs truncate">{value}</span>
                </div>
              )
            })}
          </div>

          {/* Record actions */}
          {boundActions.length > 0 && (
            <div className="mt-2 pt-2 border-t flex flex-wrap justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              <RecordActions
                record={card}
                actions={boundActions}
                onExecute={executeAction}
                isLoading={isActionLoading}
                size="sm"
                className="flex-wrap"
              />
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  // -- Column aggregate --
  const getColumnAggregate = (column: KanbanColumn): string | null => {
    if (!aggregateField) return null
    const total = column.cards.reduce((sum, card) => {
      const val = parseFloat(card[aggregateField])
      return sum + (isNaN(val) ? 0 : val)
    }, 0)
    if (total === 0) return null
    return total.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
  }

  // -- Create dialog --
  const openCreateDialog = async (columnId?: string) => {
    try {
      const resp = await fetch(`/api/views/${definition.model}/form`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (resp.ok) {
        const result = await resp.json()
        setFormDefinition(result.data)
      } else {
        setFormDefinition(definition)
      }
    } catch {
      setFormDefinition(definition)
    }

    // Pre-fill the groupBy field — use provided column or default to first real column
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
      const resp = await fetch(`/api/data/${definition.model}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      })
      if (resp.ok) {
        toast.success(t('base.msg.record_created'))
        setShowCreateDialog(false)
        setFormState({})
        fetchData()
      } else {
        const err = await resp.json()
        toast.error(err.error || t('base.msg.create_failed'))
      }
    } catch {
      toast.error(t('base.msg.create_failed'))
    }
  }

  const renderSingleField = (fieldName: string) => {
    const fieldDef = formDefinition?.fields?.[fieldName]
    if (!fieldDef) return null
    if (SYSTEM_FIELDS.includes(fieldName)) return null
    if (fieldDef.widget === 'chatter') return null

    const fieldProps = {
      name: fieldName,
      label: fieldDef.string || fieldName,
      required: fieldDef.required,
      value: formState[fieldName],
      onChange: (val: any) => handleFieldChange(fieldName, val),
    }

    switch (fieldDef.type) {
      case 'char': case 'string': case 'varchar':
        return <StringField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} maxLength={fieldDef.length} />
      case 'text':
        return <TextField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />
      case 'html':
        return <HtmlField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />
      case 'integer': case 'smallint': case 'serial': case 'number':
        return <NumberField key={fieldName} {...fieldProps} type="integer" placeholder={fieldDef.placeholder} />
      case 'float': case 'double': case 'real':
        return <NumberField key={fieldName} {...fieldProps} type="float" placeholder={fieldDef.placeholder} />
      case 'decimal': case 'numeric':
        return <NumberField key={fieldName} {...fieldProps} type="float" step={fieldDef.step || Math.pow(10, -(fieldDef.scale || 2))} placeholder={fieldDef.placeholder} />
      case 'money':
        return <MoneyField key={fieldName} {...fieldProps} currency={fieldDef.currency} />
      case 'boolean':
        return <BooleanField key={fieldName} {...fieldProps} value={!!formState[fieldName]} />
      case 'date':
        return <DateField key={fieldName} {...fieldProps} />
      case 'datetime': case 'timestamp': case 'timestamptz':
        return <DateField key={fieldName} {...fieldProps} includeTime />
      case 'time':
        return <TimeField key={fieldName} {...fieldProps} />
      case 'selection': case 'enum':
        return <SelectionField key={fieldName} {...fieldProps} options={fieldDef.selection || (fieldDef.enum || []).map((v: string) => [v, v])} placeholder={fieldDef.placeholder} />
      case 'many2one': case 'relation':
        return <Many2OneField key={fieldName} {...fieldProps} relation={fieldDef.relation || fieldDef.reference?.table} token={token} placeholder={fieldDef.placeholder} />
      case 'email':
        return <EmailField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'phone':
        return <PhoneField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'password':
        return <PasswordField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'url':
        return <UrlField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'slug':
        return <SlugField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'color':
        return <ColorField key={fieldName} {...fieldProps} />
      case 'uuid':
        return <UuidField key={fieldName} name={fieldName} label={fieldDef.string || fieldName} value={formState[fieldName]} />
      case 'json': case 'jsonb':
        return <JsonField key={fieldName} {...fieldProps} rows={fieldDef.rows} />
      case 'bytea': case 'blob': case 'binary':
        return <FileField key={fieldName} {...fieldProps} accept={fieldDef.accept} />
      default:
        return <StringField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
    }
  }

  const renderGroup = (group: any, index: number) => {
    const cols = group.columns || 2
    return (
      <div key={group.string || `group-${index}`}>
        {group.string && (
          <>
            <h3 className="text-sm font-medium text-muted-foreground mb-3">{group.string}</h3>
            <Separator className="mb-4" />
          </>
        )}
        <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-4 mb-4`}>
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

    // Fallback: flat field list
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

  return (
    <div className="flex flex-col h-full max-w-full overflow-hidden">
      {/* Toolbar — search + create */}
      <div className="flex items-center gap-2 pb-3 shrink-0">
        {definition.search !== false && (
          <div className="relative">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('base.kanban.search')}
              className="ps-9 w-48"
            />
          </div>
        )}
        <div className="flex-1" />
        {definition.create && (
          <Button onClick={() => openCreateDialog()}>
            <Plus className="h-4 w-4" />
            {t('base.action.create')}
          </Button>
        )}
      </div>

      {/* Kanban Board — skeleton while loading */}
      {loading ? (
        <div className="flex gap-4 overflow-x-auto flex-1 min-h-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex-shrink-0 w-72 space-y-3">
              <Skeleton className="h-10 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : null}

      {/* Kanban Board — scrolls independently */}
      {!loading && (
      <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 pb-2">
        <div className="flex gap-4 pb-4" style={{ minWidth: 'max-content' }}>
          {columns.map(column => {
            const aggregate = getColumnAggregate(column)
            const isOver = dragOverColumn === column.id

            return (
              <div
                key={column.id}
                className={cn(
                  'flex-shrink-0 w-72 rounded-lg border transition-colors flex flex-col',
                  isOver ? 'bg-accent/50 border-primary/50' : 'bg-muted/30'
                )}
                onDragOver={(e) => handleDragOver(e, column.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, column.id)}
              >
                {/* Column Header */}
                <div className="p-3 border-b">
                  <div className="flex items-center gap-2">
                    {column.color && (
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: column.color }}
                      />
                    )}
                    <h3 className="font-semibold text-sm flex-1 truncate">{column.title}</h3>
                    <Badge variant="secondary" className="text-xs shrink-0">
                      {column.cards.length}
                    </Badge>
                  </div>
                  {aggregate && (
                    <div className="text-xs text-muted-foreground mt-1">
                      {definition.fields?.[aggregateField!]?.string || aggregateField}: {aggregate}
                    </div>
                  )}
                </div>

                {/* Column Body */}
                <div className="p-2 flex-1 min-h-[150px]">
                  {column.cards.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                      <p className="text-xs">{t('base.kanban.no_items')}</p>
                    </div>
                  ) : (
                    column.cards.map(card => renderCard(card, column.id)).filter(Boolean)
                  )}
                </div>

                {/* Column Footer - Add button */}
                {definition.create && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      className="w-full h-8"
                      size="sm"
                      onClick={() => openCreateDialog(column.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('base.kanban.add')}
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent
          className={formDefinition?.layout ? 'sm:max-w-3xl' : 'sm:max-w-2xl'}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Create New {formDefinition?.name?.replace(/s$/, '') || 'Record'}</DialogTitle>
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
