import React, { useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ModelCard, type ModelCardField } from '@/components/views/ModelCard'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { RecordActions } from '../shared/RecordActions'
import type { RecordAction } from '@/hooks/useRecordActions'

export interface KanbanCard {
  id: string
  [key: string]: any
}

export interface KanbanColumn {
  id: string
  title: string
  cards: KanbanCard[]
  color?: string
  sequence?: number
}

interface KanbanPipelineProps {
  definition: any
  token: string
  columns: KanbanColumn[]
  setColumns: React.Dispatch<React.SetStateAction<KanbanColumn[]>>
  relationCache: Record<string, Record<string, string>>
  titleField: string
  cardFields: string[]
  groupByField: string
  aggregateField?: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
  onCreateInColumn?: (columnId: string) => void
  onRefresh: () => void
  boundActions: RecordAction[]
  executeAction: (record: any, action: RecordAction) => void
  isActionLoading: (recordId: string, actionCode: string) => boolean
}

export const KanbanPipeline: React.FC<KanbanPipelineProps> = ({
  definition,
  token,
  columns,
  setColumns,
  relationCache,
  titleField,
  cardFields,
  groupByField,
  aggregateField,
  onNavigate,
  onCreateInColumn,
  onRefresh,
  boundActions,
  executeAction,
  isActionLoading,
}) => {
  const { t } = useTranslation()
  const [draggedCard, setDraggedCard] = useState<KanbanCard | null>(null)
  const [draggedFromColumn, setDraggedFromColumn] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // -- Drag & Drop --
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
        onRefresh()
      } else {
        toast.success(t('base.kanban.record_moved'))
      }
    } catch {
      toast.error(t('base.msg.update_failed'))
      onRefresh()
    }
  }

  const handleDragEnd = () => {
    setDraggedCard(null)
    setDraggedFromColumn(null)
    setDragOverColumn(null)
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
        return value ? t('base.field.yes') : t('base.field.no')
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
        const cache = relationCache[fieldName]
        if (cache && cache[value]) return cache[value]
        return value
      }
      default:
        return String(value)
    }
  }

  // -- Card --
  const renderCard = (card: KanbanCard, columnId: string) => {
    const titleDef = definition.fields?.[titleField]
    const titleValue = titleDef
      ? resolveFieldValue(card, titleField, titleDef)
      : card[titleField] || card.name || t('base.field.untitled')

    const cardIsDragging = draggedCard?.id === card.id

    const imageFieldName = definition.imageField || cardFields.find((f: string) => definition.fields?.[f]?.widget === 'image')
    const imageUrl = imageFieldName ? card[imageFieldName] : undefined
    const imageLayout = (definition.imageLayout as 'cover' | 'avatar') || 'avatar'

    const mcFields: ModelCardField[] = cardFields
      .filter((f: string) => f !== imageFieldName)
      .map((fieldName: string) => {
        const fieldDef = definition.fields?.[fieldName]
        if (!fieldDef) return null
        const rawValue = card[fieldName]
        let displayValue = rawValue
        if ((fieldDef.type === 'many2one' || fieldDef.type === 'relation') && relationCache[fieldName]?.[rawValue]) {
          displayValue = relationCache[fieldName][rawValue]
        }
        return {
          name: fieldName,
          label: fieldDef.string || fieldName,
          value: displayValue,
          type: fieldDef.type,
          widget: fieldDef.widget,
          selection: fieldDef.selection,
        } as ModelCardField
      })
      .filter(Boolean) as ModelCardField[]

    const groupByDef = definition.fields?.[groupByField]
    const statusBadge = groupByDef?.widget === 'badge' && card[groupByField]
      ? { label: groupByDef.selection?.find((s: any[]) => s[0] === card[groupByField])?.[1] || card[groupByField] }
      : undefined

    return (
      <ModelCard
        key={card.id}
        title={titleValue}
        image={imageUrl}
        imageLayout={imageLayout}
        fields={mcFields}
        badge={statusBadge}
        compact
        draggable
        onDragStart={(e) => handleDragStart(e, card, columnId)}
        onDragEnd={handleDragEnd}
        onClick={() => { if (!isDragging) onNavigate?.('form', card.id, 'view') }}
        className={cn(
          'mb-3',
          cardIsDragging ? 'opacity-50 scale-95' : ''
        )}
        footer={boundActions.length > 0 ? (
          <div className="flex flex-wrap justify-end gap-1">
            <RecordActions
              record={card}
              actions={boundActions}
              onExecute={executeAction}
              isLoading={isActionLoading}
              size="sm"
              className="flex-wrap"
            />
          </div>
        ) : undefined}
      />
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

  return (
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
              {definition.create && onCreateInColumn && (
                <div className="p-2 border-t">
                  <Button
                    variant="ghost"
                    className="w-full h-8"
                    size="sm"
                    onClick={() => onCreateInColumn(column.id)}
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
  )
}
