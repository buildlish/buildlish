import React, { useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToken } from '@/core/AppContext'

/**
 * Universal version-history timeline. Hits `/api/v1/versions/:type/:id`
 * and renders each version as a chronological card. Re-usable for any
 * resource that emits VersionService events — modules today, records
 * tomorrow.
 */

interface VersionRow {
  id: string
  resourceType: string
  resourceId: string
  versionNumber: number
  action: string
  semver: string | null
  summary: string | null
  actorName: string | null
  branch: string
  metadata: Record<string, any> | null
  createdAt: string
}

interface Props {
  resourceType: string
  resourceId: string
  limit?: number
}

const actionVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  installed: 'default',
  upgraded: 'default',
  uninstalled: 'destructive',
  rolled_back: 'secondary',
  restored: 'secondary',
  created: 'default',
  updated: 'outline',
  deleted: 'destructive',
}

export const VersionHistory: React.FC<Props> = ({ resourceType, resourceId, limit = 50 }) => {
  const token = useToken()
  const [rows, setRows] = useState<VersionRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetch(`/api/v1/versions/${encodeURIComponent(resourceType)}/${encodeURIComponent(resourceId)}?limit=${limit}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((r) => {
        if (cancelled) return
        if (r.success) setRows(r.data || [])
        else setError(r.error || 'Failed to load history')
      })
      .catch((e) => {
        if (!cancelled) setError(e?.message || 'Network error')
      })
    return () => { cancelled = true }
  }, [resourceType, resourceId, limit, token])

  if (error) {
    return (
      <div>
        <h3 className="text-base font-semibold mb-3">Version History</h3>
        <p className="text-sm text-muted-foreground">Could not load history: {error}</p>
      </div>
    )
  }

  if (rows === null) {
    return (
      <div>
        <h3 className="text-base font-semibold mb-3">Version History</h3>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div>
        <h3 className="text-base font-semibold mb-3">Version History</h3>
        <p className="text-sm text-muted-foreground">No version events recorded yet.</p>
      </div>
    )
  }

  return (
    <div>
      <h3 className="text-base font-semibold mb-3">Version History</h3>
      <div className="space-y-2">
        {rows.map((v) => (
          <Card key={v.id}>
            <CardContent className="p-3 flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge variant={actionVariant[v.action] || 'outline'}>{v.action}</Badge>
                <span className="text-sm font-medium">v{v.versionNumber}</span>
                {v.semver && <span className="text-xs text-muted-foreground">({v.semver})</span>}
                <span className="ms-auto text-xs text-muted-foreground">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
              </div>
              {v.summary && <p className="text-sm">{v.summary}</p>}
              {v.actorName && <p className="text-xs text-muted-foreground">by {v.actorName}</p>}
              {v.metadata?.migrationsApplied && Array.isArray(v.metadata.migrationsApplied) && v.metadata.migrationsApplied.length > 0 && (
                <p className="text-xs text-muted-foreground">Migrations: {v.metadata.migrationsApplied.join(', ')}</p>
              )}
              {v.metadata?.cascadedDeps && Array.isArray(v.metadata.cascadedDeps) && v.metadata.cascadedDeps.length > 0 && (
                <p className="text-xs text-muted-foreground">Cascaded dependencies: {v.metadata.cascadedDeps.join(', ')}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
