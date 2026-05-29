import React, { useState, useEffect, useCallback } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ArrowRight, History, RotateCcw, User } from 'lucide-react'
import { modelToEndpoint, cn } from '@/lib/utils'
import { toast } from 'sonner'

interface VersionHistoryProps {
  model: string
  recordId: string
  token: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface AuditEntry {
  id: string
  tableName: string
  recordId: string
  action: 'create' | 'update' | 'delete'
  oldValue?: Record<string, any>
  newValue?: Record<string, any>
  userId?: string
  username?: string
  createdAt: string
}

const SYSTEM_FIELDS = new Set([
  'created_at',
  'updated_at',
  'createdAt',
  'updatedAt',
  'created_by',
  'updated_by',
  'createdBy',
  'updatedBy',
])

function timeAgo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diffMs = now - then
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHour = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHour / 24)

  if (diffSec < 60) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffHour < 24) return `${diffHour}h ago`
  if (diffDay < 30) return `${diffDay}d ago`
  return new Date(dateStr).toLocaleDateString()
}

function formatValue(val: any): string {
  if (val === null || val === undefined) return '(empty)'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}

const actionColor: Record<string, string> = {
  create: 'bg-green-500',
  update: 'bg-blue-500',
  delete: 'bg-red-500',
}

const actionBadgeVariant: Record<string, string> = {
  create: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  update: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  delete: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
}

const actionLabel: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
}

export const VersionHistory: React.FC<VersionHistoryProps> = ({
  model,
  recordId,
  token,
  open,
  onOpenChange,
}) => {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [restoringId, setRestoringId] = useState<string | null>(null)

  const endpoint = modelToEndpoint(model)

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true)
    try {
      const domain = JSON.stringify([
        ['tableName', '=', endpoint],
        ['recordId', '=', recordId],
      ])
      const res = await fetch(
        `/api/data/audit_logs?domain=${encodeURIComponent(domain)}&order=createdAt desc&limit=50`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      )
      // audit_logs has no BaseModel registered (the table is created
      // by AuditLogger via raw SQL), so /api/data/audit_logs 404s. Show
      // an empty timeline instead of a toast — a missing audit feed is
      // not an error worth nagging the user about.
      if (res.status === 404) { setEntries([]); return }
      if (!res.ok) throw new Error('Failed to fetch audit logs')
      const data = await res.json()
      setEntries(data.data ?? data.records ?? data ?? [])
    } catch (err) {
      // Network / auth failure (not a missing endpoint) — still tell
      // the user something went wrong but stay silent on 404s.
      toast.error('Failed to load version history')
    } finally {
      setLoading(false)
    }
  }, [endpoint, recordId, token])

  useEffect(() => {
    if (open) {
      fetchAuditLogs()
    }
  }, [open, fetchAuditLogs])

  const handleRestore = async (entry: AuditEntry) => {
    if (!entry.oldValue) return
    setRestoringId(entry.id)
    try {
      const restoreData: Record<string, any> = {}
      for (const key of Object.keys(entry.oldValue)) {
        if (!SYSTEM_FIELDS.has(key)) {
          restoreData[key] = entry.oldValue[key]
        }
      }
      const res = await fetch(`/api/data/${endpoint}/${recordId}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(restoreData),
      })
      if (!res.ok) throw new Error('Restore failed')
      toast.success('Record restored to selected version')
      fetchAuditLogs()
    } catch (err) {
      toast.error('Failed to restore version')
    } finally {
      setRestoringId(null)
    }
  }

  const getChangedFields = (entry: AuditEntry) => {
    const fields: { name: string; oldVal: any; newVal: any }[] = []
    if (!entry.oldValue || !entry.newValue) return fields
    const allKeys = new Set([
      ...Object.keys(entry.oldValue),
      ...Object.keys(entry.newValue),
    ])
    for (const key of allKeys) {
      if (SYSTEM_FIELDS.has(key)) continue
      const oldVal = entry.oldValue[key]
      const newVal = entry.newValue[key]
      if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        fields.push({ name: key, oldVal, newVal })
      }
    }
    return fields
  }

  const renderCreateEntry = (entry: AuditEntry) => {
    if (!entry.newValue) {
      return <p className="text-sm text-muted-foreground">Record created</p>
    }
    const fields = Object.entries(entry.newValue).filter(
      ([key]) => !SYSTEM_FIELDS.has(key)
    )
    return (
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">Record created</p>
        {fields.length > 0 && (
          <div className="mt-1.5 space-y-1">
            {fields.slice(0, 10).map(([key, val]) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {key}:
                </span>
                <span className="bg-green-50 dark:bg-green-950/30 text-xs rounded px-1.5 py-0.5">
                  {formatValue(val)}
                </span>
              </div>
            ))}
            {fields.length > 10 && (
              <span className="text-xs text-muted-foreground">
                +{fields.length - 10} more fields
              </span>
            )}
          </div>
        )}
      </div>
    )
  }

  const renderUpdateEntry = (entry: AuditEntry) => {
    const changes = getChangedFields(entry)
    if (changes.length === 0) {
      return <p className="text-sm text-muted-foreground">No field changes detected</p>
    }
    return (
      <div className="space-y-2">
        {changes.map((change) => (
          <div key={change.name} className="space-y-0.5">
            <span className="text-xs font-medium text-muted-foreground">
              {change.name}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="bg-red-50 dark:bg-red-950/30 line-through text-xs rounded px-1.5 py-0.5">
                {formatValue(change.oldVal)}
              </span>
              <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
              <span className="bg-green-50 dark:bg-green-950/30 text-xs rounded px-1.5 py-0.5">
                {formatValue(change.newVal)}
              </span>
            </div>
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          disabled={restoringId === entry.id}
          onClick={() => handleRestore(entry)}
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
          {restoringId === entry.id ? 'Restoring...' : 'Restore to this version'}
        </Button>
      </div>
    )
  }

  const renderDeleteEntry = () => (
    <p className="text-sm text-muted-foreground">Record deleted</p>
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[500px] sm:max-w-[500px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Version History
          </SheetTitle>
        </SheetHeader>

        <Separator className="my-4" />

        {loading ? (
          <div className="space-y-6 mt-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-3 w-3 rounded-full shrink-0 mt-1" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <History className="h-10 w-10 mb-3 opacity-40" />
            <p className="text-sm">No history found for this record</p>
          </div>
        ) : (
          <TooltipProvider>
            <div className="relative mt-4">
              {/* Timeline vertical line */}
              <div className="absolute left-[5px] top-2 bottom-2 w-px bg-border" />

              <div className="space-y-6">
                {entries.map((entry) => (
                  <div key={entry.id} className="relative flex gap-3">
                    {/* Timeline dot */}
                    <div
                      className={cn(
                        'h-2.5 w-2.5 rounded-full shrink-0 mt-1.5 ring-2 ring-background z-10',
                        actionColor[entry.action] ?? 'bg-gray-500'
                      )}
                    />

                    {/* Entry content */}
                    <div className="flex-1 min-w-0">
                      {/* Header row */}
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge
                          variant="secondary"
                          className={cn(
                            'text-[10px] px-1.5 py-0 font-medium',
                            actionBadgeVariant[entry.action]
                          )}
                        >
                          {actionLabel[entry.action] ?? entry.action}
                        </Badge>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="text-xs text-muted-foreground cursor-default">
                              {timeAgo(entry.createdAt)}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {new Date(entry.createdAt).toLocaleString()}
                          </TooltipContent>
                        </Tooltip>

                        {(entry.username || entry.userId) && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <User className="h-3 w-3" />
                            {entry.username ?? entry.userId}
                          </span>
                        )}
                      </div>

                      {/* Body */}
                      {entry.action === 'create' && renderCreateEntry(entry)}
                      {entry.action === 'update' && renderUpdateEntry(entry)}
                      {entry.action === 'delete' && renderDeleteEntry()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TooltipProvider>
        )}
      </SheetContent>
    </Sheet>
  )
}
