import React, { useState } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { RecordActions } from '../shared/RecordActions'
import type { RecordAction } from '@/hooks/useRecordActions'
import type { KanbanCard, KanbanColumn } from './KanbanPipeline'

interface KanbanBoardProps {
  definition: any
  columns: KanbanColumn[]
  relationCache: Record<string, Record<string, string>>
  titleField: string
  cardFields: string[]
  groupByField: string
  aggregateField?: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
  boundActions: RecordAction[]
  executeAction: (record: any, action: RecordAction) => void
  isActionLoading: (recordId: string, actionCode: string) => boolean
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  definition,
  columns,
  relationCache,
  titleField,
  cardFields,
  groupByField: _groupByField,
  aggregateField,
  onNavigate,
  boundActions,
  executeAction,
  isActionLoading,
}) => {
  const { t } = useTranslation()
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  const toggleGroup = (columnId: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev)
      if (next.has(columnId)) next.delete(columnId)
      else next.add(columnId)
      return next
    })
  }

  const resolveDisplayValue = (card: KanbanCard, fieldName: string): React.ReactNode => {
    const fieldDef = definition.fields?.[fieldName]
    if (!fieldDef) return card[fieldName] ?? ''
    const value = card[fieldName]
    if (value === null || value === undefined || value === '') return <span className="text-muted-foreground">—</span>

    switch (fieldDef.type) {
      case 'datetime': case 'timestamptz': case 'timestamp':
        return new Date(value).toLocaleDateString()
      case 'date':
        return new Date(value).toLocaleDateString()
      case 'boolean':
        return value ? t('base.field.yes') : t('base.field.no')
      case 'decimal': case 'numeric': case 'float': case 'double': case 'money': {
        const num = parseFloat(value)
        return isNaN(num) ? value : num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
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
        return typeof value === 'string' && value.length > 80 ? value.slice(0, 80) + '…' : String(value)
    }
  }

  // Visible fields for the row — title + card fields (compact)
  const visibleFields = [titleField, ...cardFields.filter(f => f !== titleField)].slice(0, 6)

  const getColumnAggregate = (column: KanbanColumn): string | null => {
    if (!aggregateField) return null
    const total = column.cards.reduce((sum, card) => {
      const val = parseFloat(card[aggregateField])
      return sum + (isNaN(val) ? 0 : val)
    }, 0)
    if (total === 0) return null
    return total.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
  }

  const allEmpty = columns.every(c => c.cards.length === 0)
  if (allEmpty) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground py-16">
        <p className="text-sm">{t('base.kanban.no_items')}</p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto min-h-0 pb-2 space-y-2">
      {columns.map(column => {
        const isCollapsed = collapsedGroups.has(column.id)
        const aggregate = getColumnAggregate(column)

        return (
          <div key={column.id} className="rounded-lg border overflow-hidden">
            {/* Group Header */}
            <button
              type="button"
              className="w-full flex items-center gap-2 px-4 py-2.5 bg-muted/40 hover:bg-muted/60 transition-colors text-start"
              onClick={() => toggleGroup(column.id)}
            >
              {isCollapsed
                ? <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
              {column.color && (
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: column.color }}
                />
              )}
              <span className="font-medium text-sm flex-1 truncate">{column.title}</span>
              <Badge variant="secondary" className="text-xs">
                {column.cards.length}
              </Badge>
              {aggregate && (
                <span className="text-xs text-muted-foreground ms-2">
                  {definition.fields?.[aggregateField!]?.string || aggregateField}: {aggregate}
                </span>
              )}
            </button>

            {/* Rows */}
            {!isCollapsed && column.cards.length > 0 && (
              <div className="divide-y">
                {/* Table header */}
                <div className="flex items-center px-4 py-1.5 bg-muted/20 text-xs font-medium text-muted-foreground">
                  {visibleFields.map(fieldName => (
                    <div key={fieldName} className={cn('truncate', fieldName === titleField ? 'flex-[2] min-w-0' : 'flex-1 min-w-0')}>
                      {t(definition.fields?.[fieldName]?.string || fieldName)}
                    </div>
                  ))}
                  {boundActions.length > 0 && <div className="w-20 shrink-0" />}
                </div>

                {/* Table rows */}
                {column.cards.map(card => (
                  <div
                    key={card.id}
                    className="flex items-center px-4 py-2 hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => onNavigate?.('form', card.id, 'view')}
                  >
                    {visibleFields.map(fieldName => (
                      <div key={fieldName} className={cn('text-sm truncate', fieldName === titleField ? 'flex-[2] min-w-0 font-medium' : 'flex-1 min-w-0')}>
                        {resolveDisplayValue(card, fieldName)}
                      </div>
                    ))}
                    {boundActions.length > 0 && (
                      <div className="w-20 shrink-0 flex justify-end" onClick={e => e.stopPropagation()}>
                        <RecordActions
                          record={card}
                          actions={boundActions}
                          onExecute={executeAction}
                          isLoading={isActionLoading}
                          size="sm"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
