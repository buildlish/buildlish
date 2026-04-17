import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { formatDistanceToNow, format, isToday, isYesterday, parseISO } from 'date-fns'
import { Activity, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { serverSearch, type SearchParams } from '@/lib/searchApi'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface TimelineViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

interface DateGroup {
  label: string
  records: any[]
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PAGE_SIZE = 50

const TYPE_COLORS: Record<string, string> = {
  email: 'bg-blue-500',
  call: 'bg-green-500',
  meeting: 'bg-purple-500',
  note: 'bg-amber-500',
  task: 'bg-rose-500',
  todo: 'bg-rose-500',
  sms: 'bg-teal-500',
  document: 'bg-indigo-500',
  internal: 'bg-slate-500',
}

/**
 * A stable palette for generating avatar background colours based on a
 * deterministic hash of the user name.
 */
const AVATAR_COLORS = [
  'bg-red-500',
  'bg-orange-500',
  'bg-amber-600',
  'bg-emerald-500',
  'bg-teal-500',
  'bg-cyan-600',
  'bg-blue-500',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-purple-500',
  'bg-pink-500',
  'bg-rose-500',
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Simple string hash (djb2) that returns a positive integer.
 */
function hashString(str: string): number {
  let hash = 5381
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0
  }
  return hash
}

/**
 * Pick an avatar colour deterministically from a name string.
 */
function avatarColorForName(name: string): string {
  return AVATAR_COLORS[hashString(name) % AVATAR_COLORS.length] ?? 'bg-blue-500'
}

/**
 * Auto-detect the best field name from the view definition fields map.
 * Returns the first match from the candidates list, or `fallback`.
 */
function detectField(
  fields: Record<string, any> | undefined,
  candidates: string[],
  typePredicate?: (def: any) => boolean,
  fallback?: string,
): string | undefined {
  if (!fields) return fallback

  // Explicit candidate match
  for (const c of candidates) {
    if (fields[c]) return c
  }

  // If a type predicate is supplied, walk all fields and return the first match
  if (typePredicate) {
    for (const [name, def] of Object.entries(fields)) {
      if (typePredicate(def)) return name
    }
  }

  return fallback
}

/**
 * Format a date value into a human-readable group label.
 */
function formatGroupLabel(date: Date, t: (k: string) => string): string {
  if (isToday(date)) return t('base.timeline.today')
  if (isYesterday(date)) return t('base.timeline.yesterday')
  return format(date, 'EEE, MMM d')
}

/**
 * Parse a date value from the record. Handles ISO strings and Date objects.
 */
function toDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  if (typeof value === 'string') {
    try {
      return parseISO(value)
    } catch {
      return null
    }
  }
  return null
}

/**
 * Resolve a user value that can be either a string id, a plain name, or a
 * `{ id, name }` object returned by many2one expansion.
 */
function resolveUser(value: unknown): { name: string; initials: string } | null {
  if (!value) return null

  let name = ''
  if (typeof value === 'object' && value !== null) {
    name = (value as any).name || (value as any).displayName || ''
  } else if (typeof value === 'string') {
    name = value
  }

  if (!name) return null

  const parts = name.trim().split(/\s+/)
  const first = parts[0] ?? ''
  const last = parts[parts.length - 1] ?? ''
  const initials =
    parts.length >= 2
      ? ((first[0] ?? '') + (last[0] ?? '')).toUpperCase()
      : name.slice(0, 2).toUpperCase()

  return { name, initials }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const TimelineView: React.FC<TimelineViewProps> = ({
  definition,
  token,
  onNavigate,
  searchParams,
}) => {
  const { t } = useTranslation()

  // ---- State ----
  const [records, setRecords] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

  // ---- Field detection (memoised) ----
  const fields: Record<string, any> = definition.fields || {}

  const dateField = useMemo(
    () =>
      definition.dateField ||
      detectField(
        fields,
        ['date', 'dateDeadline', 'date_deadline', 'scheduledDate', 'scheduled_date'],
        (def) =>
          def.type === 'timestamptz' ||
          def.type === 'datetime' ||
          def.type === 'timestamp' ||
          def.type === 'date',
        'createdAt',
      ),
    [definition.dateField, fields],
  )

  const titleField = useMemo(
    () =>
      definition.titleField ||
      detectField(fields, ['name', 'summary', 'title', 'subject'], undefined, 'name'),
    [definition.titleField, fields],
  )

  const descriptionField = useMemo(
    () =>
      definition.descriptionField ||
      detectField(fields, ['description', 'body', 'note', 'notes', 'content']),
    [definition.descriptionField, fields],
  )

  const userField = useMemo(
    () =>
      definition.userField ||
      detectField(
        fields,
        ['userId', 'user_id', 'assignedTo', 'assigned_to', 'assigneeId', 'assignee_id'],
        (def) => def.type === 'many2one' && def.relation === 'users',
      ),
    [definition.userField, fields],
  )

  const typeField = useMemo(
    () =>
      definition.typeField ||
      detectField(
        fields,
        ['type', 'activityType', 'activity_type', 'kind'],
        (def) => def.type === 'selection' || def.type === 'enum',
      ),
    [definition.typeField, fields],
  )

  const searchParamsKey = searchParams ? JSON.stringify(searchParams) : ''

  // ---- Reset when search criteria change ----
  const isFirstRender = React.useRef(true)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    setRecords([])
    setPage(1)
    setHasMore(true)
  }, [searchParamsKey])

  // ---- Fetch data ----
  const fetchData = useCallback(
    async (pageNum: number, append: boolean) => {
      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }

      try {
        const result = await serverSearch(
          definition.model,
          {
            ...searchParams,
            limit: PAGE_SIZE,
            page: pageNum,
            sort: dateField ? `-${dateField}` : undefined,
          },
          token,
        )

        const incoming: any[] = result.data || []

        if (append) {
          setRecords((prev) => [...prev, ...incoming])
        } else {
          setRecords(incoming)
        }

        // Determine if there are more pages
        const total = result.meta?.total ?? 0
        const totalPages = result.meta?.pages ?? Math.ceil(total / PAGE_SIZE)
        setHasMore(pageNum < totalPages && incoming.length === PAGE_SIZE)
      } catch (error) {
        console.error('Error fetching timeline data:', error)
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [definition.model, dateField, searchParamsKey, token],
  )

  // Initial load + page changes
  useEffect(() => {
    fetchData(page, page > 1)
  }, [page, fetchData])

  // ---- Group records by date ----
  const groups: DateGroup[] = useMemo(() => {
    const groupMap = new Map<string, { label: string; records: any[] }>()

    for (const record of records) {
      const date = toDate(record[dateField!])
      const key = date ? format(date, 'yyyy-MM-dd') : '__unknown__'
      const label = date ? formatGroupLabel(date, t) : t('base.timeline.unknown_date')

      if (!groupMap.has(key)) {
        groupMap.set(key, { label, records: [] })
      }
      groupMap.get(key)!.records.push(record)
    }

    // Already ordered by date DESC from the API, so Map insertion order is correct
    return Array.from(groupMap.values())
  }, [records, dateField, t])

  // ---- Resolve type label from field selection options ----
  const resolveTypeLabel = useCallback(
    (value: string): string => {
      if (!typeField || !fields[typeField]) return value
      const selection: any[] | undefined = fields[typeField].selection
      if (!selection) return value
      const match = selection.find((s: any[]) => s[0] === value)
      return match ? match[1] : value
    },
    [typeField, fields],
  )

  // ---- Get dot colour for type ----
  const getDotColor = useCallback(
    (record: any): string => {
      if (!typeField) return 'bg-primary'
      const raw = record[typeField]
      if (!raw) return 'bg-primary'
      const key = String(raw).toLowerCase()
      return TYPE_COLORS[key] || 'bg-primary'
    },
    [typeField],
  )

  // ---- Handle load more ----
  const handleLoadMore = () => {
    const nextPage = page + 1
    setPage(nextPage)
  }

  // ---- Render helpers ----

  const renderSkeleton = () => (
    <div className="space-y-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex gap-3">
          <div className="flex flex-col items-center">
            <Skeleton className="h-2.5 w-2.5 rounded-full" />
            <Skeleton className="w-0.5 flex-1 mt-1" />
          </div>
          <div className="pb-6 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-6 rounded-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-64" />
          </div>
        </div>
      ))}
    </div>
  )

  const renderEmpty = () => (
    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
      <Activity className="h-12 w-12 mb-3 opacity-50" />
      <p className="text-sm">{t('base.timeline.no_activities')}</p>
    </div>
  )

  const renderEntry = (record: any, isLast: boolean) => {
    const date = toDate(record[dateField!])
    const relativeTime = date
      ? formatDistanceToNow(date, { addSuffix: true })
      : ''

    const title = record[titleField!] || ''
    const description = descriptionField ? record[descriptionField] : undefined
    const typeValue = typeField ? record[typeField] : undefined
    const user = userField ? resolveUser(record[userField]) : null
    const dotColor = getDotColor(record)

    return (
      <div
        key={record.id}
        className={cn(
          'flex gap-3 group cursor-pointer rounded-md transition-colors hover:bg-muted/50 -mx-2 px-2 py-0.5',
        )}
        onClick={() => onNavigate?.('form', record.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onNavigate?.('form', record.id)
          }
        }}
      >
        {/* Timeline line + dot */}
        <div className="flex flex-col items-center pt-1.5">
          <div
            className={cn(
              'h-2.5 w-2.5 rounded-full border-2 border-background shrink-0',
              dotColor,
            )}
          />
          {!isLast && <div className="w-0.5 flex-1 bg-border mt-0.5" />}
        </div>

        {/* Content */}
        <div className={cn('flex-1 min-w-0', !isLast && 'pb-6')}>
          {/* Meta line: avatar, user name, relative time */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {user && (
              <Avatar className="h-6 w-6">
                <AvatarFallback
                  className={cn(
                    'text-[10px] font-medium text-white',
                    avatarColorForName(user.name),
                  )}
                >
                  {user.initials}
                </AvatarFallback>
              </Avatar>
            )}
            {user && (
              <span className="font-medium text-foreground truncate max-w-[200px]">
                {user.name}
              </span>
            )}
            {user && relativeTime && <span aria-hidden="true">&middot;</span>}
            {relativeTime && <span className="whitespace-nowrap">{relativeTime}</span>}
          </div>

          {/* Title */}
          {title && (
            <p className="mt-1 text-sm font-medium truncate">{title}</p>
          )}

          {/* Description (truncated to 2 lines) */}
          {description && (
            <p className="mt-0.5 text-sm text-muted-foreground line-clamp-2">
              {description}
            </p>
          )}

          {/* Type badge */}
          {typeValue && (
            <Badge variant="secondary" className="mt-1.5 text-xs">
              {resolveTypeLabel(String(typeValue))}
            </Badge>
          )}
        </div>
      </div>
    )
  }

  // ---- Main render ----

  if (loading) {
    return <div className="px-1">{renderSkeleton()}</div>
  }

  if (records.length === 0) {
    return renderEmpty()
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.label}>
          {/* Date group header */}
          <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 pb-2 pt-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </span>
          </div>

          {/* Entries */}
          <div>
            {group.records.map((record, idx) =>
              renderEntry(record, idx === group.records.length - 1),
            )}
          </div>
        </div>
      ))}

      {/* Load More */}
      {hasMore && (
        <div className="flex justify-center pt-2 pb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin me-2" />}
            {loadingMore
              ? t('base.timeline.loading')
              : t('base.timeline.load_more')}
          </Button>
        </div>
      )}
    </div>
  )
}
