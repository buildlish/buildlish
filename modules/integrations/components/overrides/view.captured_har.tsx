/**
 * HARViewer — registered as `view.captured_har`.
 *
 * Used when the user opens a row in the Captures list. Renders the
 * capture's slim request list (host, method, URL, status, size, time)
 * and exposes per-row "Mark as target" / "Build integration from
 * here" actions — Slice 2's hooks live here even though only the list
 * is wired up in Slice 1.
 *
 * The slim list is fetched from `GET /api/integrations/captures/:id/
 * requests` so the full HAR (potentially many MB) never crosses the
 * wire for display purposes.
 */
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'

export const key = 'view.captured_har'
export const priority = 10

interface Props {
  token: string
  recordId?: string
  formData?: Record<string, any>
  [k: string]: any
}

interface SlimRequest {
  index: number
  method: string
  url: string
  status: number
  mimeType: string
  bytes: number
  timeMs: number
  startedAt: string | null
  responsePreview: string | null
}

interface SlimPayload {
  capture: { id: string; name: string; host: string | null }
  requests: SlimRequest[]
}

const HARViewer: React.FC<Props> = ({ token, recordId, formData }) => {
  const captureId = recordId || formData?.id
  const [data, setData] = useState<SlimPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [hideAssets, setHideAssets] = useState(true)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

  useEffect(() => {
    if (!captureId) return
    setError(null)
    fetch(`/api/integrations/captures/${captureId}/requests`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res?.data) setData(res.data)
        else setError(res?.error?.message || 'Failed to load capture')
      })
      .catch((e) => setError(String(e?.message || e)))
  }, [captureId, token])

  if (!captureId) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Save the capture first to view its requests.
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 text-sm text-destructive">{error}</div>
    )
  }

  if (!data) {
    return (
      <div className="p-6 text-sm text-muted-foreground">Loading capture…</div>
    )
  }

  // Filter rules:
  //   • text filter matches URL substring (case-insensitive)
  //   • "hide assets" drops common static-asset mime types — the noise
  //     that swamps a real flow (CSS, fonts, images, sourcemaps).
  const isAsset = (r: SlimRequest) => {
    const mt = (r.mimeType || '').toLowerCase()
    if (!mt) return false
    if (mt.startsWith('image/')) return true
    if (mt.startsWith('font/')) return true
    if (mt === 'text/css' || mt === 'text/javascript') return true
    if (mt === 'application/javascript') return true
    if (mt.includes('woff')) return true
    return false
  }
  const filtered = data.requests.filter((r) => {
    if (hideAssets && isAsset(r)) return false
    if (filter && !r.url.toLowerCase().includes(filter.toLowerCase())) return false
    return true
  })

  const onMarkTarget = async (req: SlimRequest) => {
    // Slice 2 will create a draft Integration here. For now, surface a
    // toast so the operator knows the action is registered but not yet
    // wired — keeps expectations clean.
    toast.message('Target marked (preview)', {
      description: `${req.method} ${shortUrl(req.url)} — integration generation lands in Slice 2.`,
    })
  }

  return (
    <div className="space-y-3 p-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter URL…"
          className="h-8 px-2.5 rounded-md border border-border bg-background text-sm flex-1 min-w-[200px]"
        />
        <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground select-none">
          <input
            type="checkbox"
            checked={hideAssets}
            onChange={(e) => setHideAssets(e.target.checked)}
            className="h-3.5 w-3.5"
          />
          Hide static assets
        </label>
        <span className="text-xs text-muted-foreground ms-auto">
          {filtered.length} / {data.requests.length} requests
        </span>
      </div>

      {/* Request table */}
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="grid grid-cols-[60px_60px_1fr_70px_80px_60px] gap-2 px-3 py-2 bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground font-medium border-b border-border">
          <div>#</div>
          <div>Method</div>
          <div>URL</div>
          <div>Status</div>
          <div>Size</div>
          <div></div>
        </div>
        <div className="max-h-[520px] overflow-y-auto">
          {filtered.map((r) => {
            const isSelected = selectedIdx === r.index
            return (
              <div
                key={r.index}
                className={`grid grid-cols-[60px_60px_1fr_70px_80px_60px] gap-2 px-3 py-2 text-xs border-b border-border/60 last:border-b-0 hover:bg-accent/40 cursor-pointer ${isSelected ? 'bg-accent/60' : ''}`}
                onClick={() => setSelectedIdx(isSelected ? null : r.index)}
              >
                <div className="text-muted-foreground font-mono">{r.index}</div>
                <div className={`font-medium font-mono ${methodColor(r.method)}`}>{r.method}</div>
                <div className="truncate font-mono" title={r.url}>{shortUrl(r.url)}</div>
                <div className={`font-mono ${statusColor(r.status)}`}>{r.status || '—'}</div>
                <div className="text-muted-foreground font-mono">{formatBytes(r.bytes)}</div>
                <div onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => onMarkTarget(r)}
                    className="h-6 px-2 rounded text-[10px] font-medium border border-border hover:bg-accent transition-colors"
                    title="Mark this request as the integration target"
                  >
                    Target
                  </button>
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              No requests match your filter.
            </div>
          )}
        </div>
      </div>

      {/* Selected-request detail */}
      {selectedIdx !== null && (() => {
        const r = data.requests.find((x) => x.index === selectedIdx)
        if (!r) return null
        return (
          <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-2">
            <div className="flex items-center gap-2">
              <span className={`font-mono font-medium ${methodColor(r.method)}`}>{r.method}</span>
              <span className={`font-mono ${statusColor(r.status)}`}>{r.status}</span>
              <span className="text-muted-foreground">{r.mimeType || 'unknown'}</span>
              <span className="ms-auto text-muted-foreground">{r.timeMs} ms</span>
            </div>
            <div className="font-mono text-muted-foreground break-all">{r.url}</div>
            {r.responsePreview && (
              <details>
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  Response preview
                </summary>
                <pre className="mt-1.5 max-h-40 overflow-auto bg-background p-2 rounded border border-border whitespace-pre-wrap">
                  {r.responsePreview}
                </pre>
              </details>
            )}
          </div>
        )
      })()}
    </div>
  )
}

// ── Helpers ─────────────────────────────────────────────────────────

function shortUrl(url: string): string {
  try {
    const u = new URL(url)
    return u.pathname + (u.search || '')
  } catch {
    return url
  }
}

function methodColor(method: string): string {
  switch (method.toUpperCase()) {
    case 'GET':    return 'text-emerald-600'
    case 'POST':   return 'text-amber-600'
    case 'PUT':
    case 'PATCH':  return 'text-violet-600'
    case 'DELETE': return 'text-red-600'
    default:       return 'text-foreground'
  }
}

function statusColor(s: number): string {
  if (s >= 500) return 'text-red-600'
  if (s >= 400) return 'text-amber-600'
  if (s >= 300) return 'text-blue-600'
  if (s >= 200) return 'text-emerald-600'
  return 'text-muted-foreground'
}

function formatBytes(n: number): string {
  if (!n || n < 1024) return `${n || 0} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export default HARViewer
