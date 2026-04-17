import React from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export interface ModelCardField {
  name: string
  label: string
  value: any
  type: string
  widget?: string
  selection?: Array<[string, string]>
}

export interface ModelCardProps {
  /** Card title */
  title: React.ReactNode
  /** Image URL — displayed as cover or avatar on the card */
  image?: string
  /** Image display mode */
  imageLayout?: 'cover' | 'avatar'
  /** Fields to render on the card body */
  fields?: ModelCardField[]
  /** Badge text (e.g. status) */
  badge?: { label: string; variant?: 'default' | 'secondary' | 'destructive' | 'outline' }
  /** Footer content (e.g. actions) */
  footer?: React.ReactNode
  /** Click handler */
  onClick?: () => void
  /** Drag props */
  draggable?: boolean
  onDragStart?: React.DragEventHandler
  onDragEnd?: React.DragEventHandler
  /** Extra class names */
  className?: string
  /** Compact mode for kanban cards */
  compact?: boolean
}

const badgeVariantMap: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  active: 'default',
  done: 'default',
  completed: 'default',
  confirmed: 'default',
  approved: 'default',
  won: 'default',
  available: 'default',
  draft: 'secondary',
  new: 'secondary',
  pending: 'secondary',
  reserved: 'secondary',
  open: 'secondary',
  cancelled: 'outline',
  closed: 'outline',
  lost: 'destructive',
  sold: 'destructive',
  maintenance: 'outline',
}

function getBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  return badgeVariantMap[status?.toLowerCase()] || 'secondary'
}

/** Format a field value for card display */
export function formatCardValue(field: ModelCardField, t?: (key: string) => string): React.ReactNode {
  const { value, type, widget, selection } = field
  if (value === null || value === undefined || value === '') return null

  // Image widget — render inline thumbnail
  if (widget === 'image' && value) {
    return (
      <img
        src={value}
        alt=""
        className="h-6 w-6 rounded object-cover"
      />
    )
  }

  switch (type) {
    case 'datetime': case 'timestamptz': case 'timestamp':
      return new Date(value).toLocaleDateString()
    case 'date':
      return new Date(value).toLocaleDateString()
    case 'boolean':
      return value ? (t ? t('base.field.yes') : 'Yes') : (t ? t('base.field.no') : 'No')
    case 'decimal': case 'numeric': case 'float': case 'double': case 'money': {
      const num = parseFloat(value)
      if (isNaN(num)) return value
      return num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    }
    case 'integer': case 'number':
      return Number(value).toLocaleString()
    case 'selection': case 'enum': {
      const option = selection?.find((s: any[]) => s[0] === value)
      const label = option?.[1] || value
      if (widget === 'badge') {
        return <Badge variant={getBadgeVariant(value)} className="text-xs">{label}</Badge>
      }
      return label
    }
    default:
      return typeof value === 'string' && value.length > 60
        ? value.slice(0, 60) + '…'
        : String(value)
  }
}

/**
 * ModelCard — Reusable record card component.
 *
 * Used by KanbanView for drag-and-drop cards, and available for
 * any grid/gallery view that needs to display model records as cards.
 *
 * Supports:
 * - Cover image or avatar image
 * - Title with optional badge
 * - Configurable field list
 * - Compact mode for dense layouts (kanban)
 * - Drag-and-drop
 */
export const ModelCard: React.FC<ModelCardProps> = ({
  title,
  image,
  imageLayout = 'cover',
  fields = [],
  badge,
  footer,
  onClick,
  draggable,
  onDragStart,
  onDragEnd,
  className,
  compact = false,
}) => {
  const padding = compact ? 'p-3' : 'p-4'

  return (
    <Card
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={cn(
        'overflow-hidden transition-all',
        onClick && 'cursor-pointer hover:shadow-md',
        draggable && 'cursor-grab active:cursor-grabbing',
        className
      )}
    >
      {/* Cover image */}
      {image && imageLayout === 'cover' && (
        <div className="relative w-full aspect-video bg-muted">
          <img
            src={image}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      )}

      <CardContent className={padding}>
        {/* Title row with optional avatar */}
        <div className="flex items-start gap-3">
          {image && imageLayout === 'avatar' && (
            <img
              src={image}
              alt=""
              className="h-10 w-10 rounded-full object-cover shrink-0 border"
            />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <span className={cn(
                'font-semibold leading-tight truncate',
                compact ? 'text-sm' : 'text-base'
              )}>
                {title}
              </span>
              {badge && (
                <Badge
                  variant={badge.variant || getBadgeVariant(badge.label)}
                  className="text-xs shrink-0"
                >
                  {badge.label}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Fields */}
        {fields.length > 0 && (
          <div className={cn('space-y-1', image && imageLayout === 'avatar' ? 'ms-13' : 'mt-2')}>
            {fields.map((field) => {
              const rendered = formatCardValue(field)
              if (!rendered) return null
              return (
                <div key={field.name} className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground shrink-0">{field.label}:</span>
                  <span className="text-xs truncate">{rendered}</span>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>

      {/* Footer (actions, etc.) */}
      {footer && (
        <div className={cn('border-t', padding)} onClick={e => e.stopPropagation()}>
          {footer}
        </div>
      )}
    </Card>
  )
}

export default ModelCard
