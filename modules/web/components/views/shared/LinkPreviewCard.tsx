import React, { useCallback, useRef, useState } from 'react'
import {
  HoverCard,
  HoverCardTrigger,
  HoverCardContent,
} from '@/components/ui/hover-card'
import { Skeleton } from '@/components/ui/skeleton'
import { useTranslation } from '@/lib/i18n'
import { modelToEndpoint } from '@/lib/utils'

interface LinkPreviewCardProps {
  model: string
  recordId: string
  token: string
  children: React.ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
}

/** System fields that should never appear in the preview grid. */
const SYSTEM_FIELDS = new Set([
  'id',
  'created_at',
  'updated_at',
  'created_by',
  'updated_by',
  'company_id',
  'companyId',
  'active',
  'password',
  'password_hash',
])

/** Candidate keys for deriving a human-readable record title. */
const TITLE_KEYS = [
  'display_name',
  'displayName',
  'name',
  'title',
  'subject',
  'label',
  'code',
  'reference',
]

/**
 * Returns the first truthy value from the record for the given candidate keys.
 */
function resolveTitle(record: Record<string, unknown>): string {
  for (const key of TITLE_KEYS) {
    const val = record[key]
    if (val && typeof val === 'string') return val
    if (val && typeof val === 'object' && (val as Record<string, unknown>).name) {
      return String((val as Record<string, unknown>).name)
    }
  }
  return String(record.id ?? 'Record')
}

/**
 * Returns true when the value looks presentable in the preview card.
 */
function isPreviewableValue(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (typeof value === 'number' || typeof value === 'boolean') return true
  if (typeof value === 'object' && (value as Record<string, unknown>).name) return true
  return false
}

/**
 * Formats a value for display: resolves many2one objects to their name,
 * booleans to Yes/No, and truncates long strings.
 */
function formatValue(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object' && (value as Record<string, unknown>).name) {
    return String((value as Record<string, unknown>).name)
  }
  const str = String(value)
  return str.length > 60 ? str.slice(0, 57) + '...' : str
}

/**
 * Turns a snake_case or camelCase key into a human-friendly label.
 */
function keyToLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Formats an ISO timestamp into a short human-readable string.
 */
function formatTimestamp(value: unknown): string {
  if (!value || typeof value !== 'string') return ''
  try {
    const date = new Date(value)
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return String(value)
  }
}

const MAX_PREVIEW_FIELDS = 6

export const LinkPreviewCard: React.FC<LinkPreviewCardProps> = ({
  model,
  recordId,
  token,
  children,
  side = 'bottom',
  align = 'center',
}) => {
  const { t } = useTranslation()
  const cacheRef = useRef<Record<string, unknown> | null>(null)
  const [record, setRecord] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const fetchRecord = useCallback(async () => {
    // Already cached — use it immediately.
    if (cacheRef.current) {
      setRecord(cacheRef.current)
      return
    }

    setLoading(true)
    setError(false)

    try {
      const endpoint = modelToEndpoint(model)
      const res = await fetch(`/api/data/${endpoint}/${recordId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const json = await res.json()
      const data = json.data ?? json
      cacheRef.current = data
      setRecord(data)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [model, recordId, token])

  /**
   * Pick up to MAX_PREVIEW_FIELDS presentable non-system fields.
   */
  const previewFields = React.useMemo(() => {
    if (!record) return []
    const entries: { key: string; label: string; value: string }[] = []
    const titleKeys = new Set(TITLE_KEYS)

    for (const [key, value] of Object.entries(record)) {
      if (entries.length >= MAX_PREVIEW_FIELDS) break
      if (SYSTEM_FIELDS.has(key)) continue
      if (titleKeys.has(key)) continue
      if (key.endsWith('__translations')) continue
      if (!isPreviewableValue(value)) continue

      entries.push({
        key,
        label: keyToLabel(key),
        value: formatValue(value),
      })
    }

    return entries
  }, [record])

  return (
    <HoverCard openDelay={300} closeDelay={100}>
      <HoverCardTrigger asChild onMouseEnter={fetchRecord}>
        {children}
      </HoverCardTrigger>
      <HoverCardContent side={side} align={align} className="w-80 p-0">
        {loading && (
          <div className="space-y-3 p-4">
            <Skeleton className="h-5 w-3/4" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
            <Skeleton className="h-3 w-1/2" />
          </div>
        )}

        {error && (
          <div className="p-4 text-sm text-muted-foreground">
            {t('base.preview.error', undefined) || 'Unable to load preview.'}
          </div>
        )}

        {record && !loading && !error && (
          <div className="space-y-3 p-4">
            {/* Title */}
            <h4 className="truncate text-sm font-semibold leading-tight">
              {resolveTitle(record)}
            </h4>

            {/* Field grid */}
            {previewFields.length > 0 && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {previewFields.map((field) => (
                  <div key={field.key} className="min-w-0">
                    <p className="truncate text-xs text-muted-foreground">
                      {field.label}
                    </p>
                    <p className="truncate text-sm">{field.value}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Timestamps */}
            {Boolean(record.created_at || record.updated_at) && (
              <div className="flex items-center gap-3 border-t pt-2 text-[10px] text-muted-foreground">
                {record.created_at ? (
                  <span>
                    {t('base.field.created', undefined) || 'Created'}:{' '}
                    {formatTimestamp(record.created_at)}
                  </span>
                ) : null}
                {record.updated_at ? (
                  <span>
                    {t('base.field.updated', undefined) || 'Updated'}:{' '}
                    {formatTimestamp(record.updated_at)}
                  </span>
                ) : null}
              </div>
            )}
          </div>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}
