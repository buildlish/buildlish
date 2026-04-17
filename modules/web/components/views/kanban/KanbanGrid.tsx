import React from 'react'
import { Badge } from '@/components/ui/badge'
import { ModelCard, type ModelCardField } from '@/components/views/ModelCard'
import { useTranslation } from '@/lib/i18n'
import { RecordActions } from '../shared/RecordActions'
import type { RecordAction } from '@/hooks/useRecordActions'
import type { KanbanCard } from './KanbanPipeline'

interface KanbanGridProps {
  definition: any
  allCards: KanbanCard[]
  relationCache: Record<string, Record<string, string>>
  titleField: string
  cardFields: string[]
  groupByField: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
  boundActions: RecordAction[]
  executeAction: (record: any, action: RecordAction) => void
  isActionLoading: (recordId: string, actionCode: string) => boolean
}

export const KanbanGrid: React.FC<KanbanGridProps> = ({
  definition,
  allCards,
  relationCache,
  titleField,
  cardFields,
  groupByField,
  onNavigate,
  boundActions,
  executeAction,
  isActionLoading,
}) => {
  const { t } = useTranslation()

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

  const renderCard = (card: KanbanCard) => {
    const titleDef = definition.fields?.[titleField]
    const titleValue = titleDef
      ? resolveFieldValue(card, titleField, titleDef)
      : card[titleField] || card.name || t('base.field.untitled')

    const imageFieldName = definition.imageField || cardFields.find((f: string) => definition.fields?.[f]?.widget === 'image')
    const imageUrl = imageFieldName ? card[imageFieldName] : undefined
    const imageLayout = (definition.imageLayout as 'cover' | 'avatar') || 'cover'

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

    // Show groupBy value as badge in grid mode
    const groupByDef = definition.fields?.[groupByField]
    let statusBadge: { label: string } | undefined
    if (groupByDef && card[groupByField]) {
      if (groupByDef.selection) {
        const option = groupByDef.selection.find((s: any[]) => s[0] === card[groupByField])
        statusBadge = { label: option?.[1] || card[groupByField] }
      } else if (groupByDef.type === 'many2one' && relationCache[groupByField]?.[card[groupByField]]) {
        statusBadge = { label: relationCache[groupByField]![card[groupByField]] as string }
      }
    }

    return (
      <ModelCard
        key={card.id}
        title={titleValue}
        image={imageUrl}
        imageLayout={imageLayout}
        fields={mcFields}
        badge={statusBadge}
        onClick={() => onNavigate?.('form', card.id, 'view')}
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

  if (allCards.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground py-16">
        <p className="text-sm">{t('base.kanban.no_items')}</p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto min-h-0 pb-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
        {allCards.map(card => renderCard(card))}
      </div>
    </div>
  )
}
