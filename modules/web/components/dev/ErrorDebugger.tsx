import React, { useState, useMemo } from 'react'
import { useErrorStore, type CapturedError, type ErrorKind } from '@/stores/errors'
import { useDevMode } from '@/lib/devMode'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertCircle, Bug, Check, ChevronDown, ChevronRight, Copy, Database,
  FileWarning, Globe, Pause, Play, Server, Terminal, Trash2, X, Zap,
} from 'lucide-react'

const KIND_META: Record<ErrorKind, { label: string; color: string; icon: React.ReactNode }> = {
  render:     { label: 'Render',     color: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',           icon: <Bug className="h-3 w-3" /> },
  uncaught:   { label: 'Uncaught',   color: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',           icon: <AlertCircle className="h-3 w-3" /> },
  promise:    { label: 'Promise',    color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300', icon: <Zap className="h-3 w-3" /> },
  console:    { label: 'console',    color: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700/40 dark:text-zinc-300',         icon: <Terminal className="h-3 w-3" /> },
  network:    { label: 'Network',    color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',    icon: <Globe className="h-3 w-3" /> },
  api:        { label: 'API',        color: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300', icon: <Server className="h-3 w-3" /> },
  validation: { label: 'Validation', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',         icon: <FileWarning className="h-3 w-3" /> },
  server:     { label: 'Server',     color: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',         icon: <Database className="h-3 w-3" /> },
  manual:     { label: 'Manual',     color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300', icon: <Bug className="h-3 w-3" /> },
}

const FILTER_OPTIONS: Array<{ key: ErrorKind | 'all'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'render', label: 'Render' },
  { key: 'uncaught', label: 'Uncaught' },
  { key: 'promise', label: 'Promise' },
  { key: 'api', label: 'API' },
  { key: 'network', label: 'Network' },
  { key: 'server', label: 'Server' },
  { key: 'console', label: 'console' },
  { key: 'validation', label: 'Validation' },
]

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour12: false })
}

function formatAsMarkdown(e: CapturedError): string {
  const lines: string[] = []
  lines.push(`# ${KIND_META[e.kind].label} error — ${e.message}`)
  lines.push('')
  lines.push(`- **kind:** ${e.kind}`)
  lines.push(`- **time:** ${new Date(e.timestamp).toISOString()}`)
  if (e.source?.file) {
    const loc = `${e.source.file}${e.source.line ? `:${e.source.line}${e.source.column ? `:${e.source.column}` : ''}` : ''}`
    lines.push(`- **source:** \`${loc}\``)
  }
  if (e.request) {
    lines.push(`- **request:** \`${e.request.method || ''} ${e.request.url || ''}\``)
  }
  if (e.response?.status !== undefined) {
    lines.push(`- **response:** ${e.response.status}`)
  }
  if (e.sql?.query) {
    lines.push(`- **sql:** \`${e.sql.query}\``)
  }
  if (e.extra) {
    lines.push(`- **extra:** \`\`\`json\n${JSON.stringify(e.extra, null, 2)}\n\`\`\``)
  }
  if (e.stack) {
    lines.push('\n## Stack')
    lines.push('```')
    lines.push(e.stack)
    lines.push('```')
  }
  if (e.componentStack) {
    lines.push('\n## Component Stack')
    lines.push('```')
    lines.push(e.componentStack)
    lines.push('```')
  }
  if (e.response?.body !== undefined) {
    lines.push('\n## Response Body')
    lines.push('```json')
    lines.push(typeof e.response.body === 'string' ? e.response.body : JSON.stringify(e.response.body, null, 2))
    lines.push('```')
  }
  return lines.join('\n')
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
      onClick={(e) => {
        e.stopPropagation()
        navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {label && <span>{copied ? 'Copied!' : label}</span>}
    </button>
  )
}

function StackFrames({ stack }: { stack: string }) {
  // Parse each stack line into { fn, file, line, col }. Surface user-code frames
  // first, push framework frames into a collapsed section.
  const lines = stack.split('\n')
  const parsed = lines.map((line) => {
    const m = line.match(/^\s*at\s+(.+?)\s+\((.*?):(\d+):(\d+)\)\s*$/) || line.match(/^\s*at\s+(.*?):(\d+):(\d+)\s*$/)
    if (!m) return { raw: line }
    if (m.length === 5) return { fn: m[1], file: m[2], line: m[3], col: m[4] }
    return { fn: '<anonymous>', file: m[1], line: m[2], col: m[3] }
  })
  return (
    <div className="text-[11px] font-mono space-y-0.5">
      {parsed.map((f, i) => {
        if (!('file' in f) || !f.file) {
          return <div key={i} className="text-muted-foreground">{f.raw}</div>
        }
        const isUser = !/node_modules|chrome-extension|^\/__vite_/.test(f.file)
        return (
          <div key={i} className={isUser ? '' : 'text-muted-foreground/70'}>
            <span className="text-foreground">{f.fn}</span>
            <span className="text-muted-foreground"> @ </span>
            <span className={isUser ? 'text-primary' : ''}>{f.file}:{f.line}:{f.col}</span>
          </div>
        )
      })}
    </div>
  )
}

function ErrorRow({ err, expanded, onToggle }: { err: CapturedError; expanded: boolean; onToggle: () => void }) {
  const meta = KIND_META[err.kind]
  const { dismiss } = useErrorStore()
  const sourceLabel = err.source?.file
    ? `${err.source.file}${err.source.line ? `:${err.source.line}` : ''}`
    : err.request?.url

  return (
    <div className="border-b last:border-0">
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() } }}
        className="w-full flex items-start gap-2 px-3 py-2 hover:bg-muted/40 text-left cursor-pointer select-none"
      >
        {expanded
          ? <ChevronDown className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
          : <ChevronRight className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />}
        <Badge className={`${meta.color} text-[10px] px-1.5 py-0 h-4 gap-1 shrink-0`}>
          {meta.icon}
          {meta.label}
        </Badge>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-medium truncate">{err.message}</div>
          {sourceLabel && (
            <div className="text-[11px] text-muted-foreground font-mono truncate">{sourceLabel}</div>
          )}
        </div>
        <div className="text-[10px] text-muted-foreground shrink-0 mt-0.5">{formatTime(err.timestamp)}</div>
        <button
          type="button"
          className="text-muted-foreground hover:text-destructive shrink-0 mt-0.5"
          onClick={(e) => { e.stopPropagation(); dismiss(err.id) }}
          title="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {expanded && (
        <div className="px-3 pb-3 space-y-2 bg-muted/20">
          <div className="flex justify-between items-center pt-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Details</span>
            <CopyButton text={formatAsMarkdown(err)} label="Copy as Markdown" />
          </div>

          {err.request && (
            <div>
              <div className="text-[10px] uppercase text-muted-foreground font-mono mb-0.5">Request</div>
              <div className="text-[11px] font-mono">{err.request.method} {err.request.url}</div>
            </div>
          )}

          {err.response && (
            <div>
              <div className="text-[10px] uppercase text-muted-foreground font-mono mb-0.5">Response — {err.response.status}</div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap break-words bg-background border rounded p-2 max-h-40 overflow-auto">
                {typeof err.response.body === 'string' ? err.response.body : JSON.stringify(err.response.body, null, 2)}
              </pre>
            </div>
          )}

          {err.sql && (
            <div>
              <div className="text-[10px] uppercase text-muted-foreground font-mono mb-0.5">SQL{err.sql.code ? ` — ${err.sql.code}` : ''}</div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap bg-background border rounded p-2">{err.sql.query}</pre>
              {err.sql.params && err.sql.params.length > 0 && (
                <pre className="text-[10px] font-mono text-muted-foreground mt-1">params: {JSON.stringify(err.sql.params)}</pre>
              )}
            </div>
          )}

          {err.stack && (
            <div>
              <div className="text-[10px] uppercase text-muted-foreground font-mono mb-0.5 flex justify-between">
                <span>Stack</span>
                <CopyButton text={err.stack} />
              </div>
              <div className="bg-background border rounded p-2 max-h-48 overflow-auto">
                <StackFrames stack={err.stack} />
              </div>
            </div>
          )}

          {err.componentStack && (
            <div>
              <div className="text-[10px] uppercase text-muted-foreground font-mono mb-0.5 flex justify-between">
                <span>Component Stack</span>
                <CopyButton text={err.componentStack} />
              </div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap bg-background border rounded p-2 max-h-40 overflow-auto">
                {err.componentStack}
              </pre>
            </div>
          )}

          {err.extra && (
            <div>
              <div className="text-[10px] uppercase text-muted-foreground font-mono mb-0.5">Extra</div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap bg-background border rounded p-2 max-h-32 overflow-auto">
                {JSON.stringify(err.extra, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Floating Error Debugger.
 *
 *   <ErrorDebugger />
 *
 * Renders a fixed-position button in the bottom-right corner showing
 * the unread error count. Click to open the full feed with filters,
 * copy buttons, stack frames, and per-error dismiss.
 */
export const ErrorDebugger: React.FC = () => {
  // Self-gate on developer mode so this component is safe to mount
  // unconditionally from main.tsx. End users never see it; toggling
  // dev mode with Cmd/Ctrl+Shift+D causes this to mount/unmount
  // reactively.
  // Single source of truth for developer mode is `lib/devMode.tsx`,
  // which the user profile dialog toggles. When that flips off the
  // gate at line 259 short-circuits and this whole component unmounts.
  const { isDevMode } = useDevMode()
  const devMode = isDevMode
  const { errors, panelOpen, filter, paused, unreadCount, setPanelOpen, setFilter, setPaused, clear } = useErrorStore()
  const [expandedId, setExpandedId] = useState<string | null>(null)

  if (!devMode) return null

  const filtered = useMemo(() => {
    if (filter === 'all') return errors
    return errors.filter((e) => e.kind === filter)
  }, [errors, filter])

  const errorCount = errors.length
  const showBadge = unreadCount > 0

  return (
    <>
      {/* Floating launcher button */}
      {!panelOpen && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className={`fixed bottom-4 end-4 z-[60] flex items-center gap-1.5 rounded-full shadow-lg border px-3 py-2 transition-all ${
            errorCount > 0
              ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
              : 'bg-background text-muted-foreground hover:text-foreground'
          }`}
          title="Open error debugger"
        >
          <Bug className="h-4 w-4" />
          <span className="text-xs font-medium">{errorCount > 0 ? `${errorCount} ${errorCount === 1 ? 'error' : 'errors'}` : 'No errors'}</span>
          {showBadge && (
            <span className="bg-background text-destructive text-[10px] font-bold rounded-full px-1.5 ms-1">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Panel */}
      {panelOpen && (
        <div className="fixed bottom-4 end-4 z-[60] w-[480px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100vh-2rem)] bg-background border rounded-lg shadow-2xl flex flex-col">
          {/* Header */}
          <div className="flex items-center gap-2 border-b px-3 py-2 shrink-0">
            <Bug className="h-4 w-4 text-destructive" />
            <span className="text-sm font-semibold">Error Debugger</span>
            <Badge variant="secondary" className="text-[10px] h-4 px-1.5">{errorCount}</Badge>
            <div className="ms-auto flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setPaused(!paused)}
                title={paused ? 'Resume capture' : 'Pause capture'}
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={clear}
                disabled={errorCount === 0}
                title="Clear all"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPanelOpen(false)}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Filter bar */}
          <div className="flex flex-wrap gap-1 border-b px-3 py-1.5 shrink-0">
            {FILTER_OPTIONS.map((opt) => {
              const count = opt.key === 'all' ? errors.length : errors.filter((e) => e.kind === opt.key).length
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilter(opt.key)}
                  className={`text-[11px] px-2 py-0.5 rounded transition-colors ${
                    filter === opt.key
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/40 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt.label}
                  {count > 0 && <span className="ms-1 opacity-70">{count}</span>}
                </button>
              )
            })}
          </div>

          {/* Status */}
          {paused && (
            <div className="text-[11px] text-amber-700 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-300 px-3 py-1 border-b shrink-0">
              Capture paused — new errors will be dropped until resumed.
            </div>
          )}

          {/* Feed */}
          <div className="flex-1 min-h-0 overflow-auto">
            {filtered.length === 0 ? (
              <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                {errorCount === 0 ? 'No errors captured. Healthy.' : 'No errors match this filter.'}
              </div>
            ) : (
              filtered.map((err) => (
                <ErrorRow
                  key={err.id}
                  err={err}
                  expanded={expandedId === err.id}
                  onToggle={() => setExpandedId(expandedId === err.id ? null : err.id)}
                />
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t px-3 py-1.5 text-[10px] text-muted-foreground flex items-center justify-between shrink-0">
            <span>Showing {filtered.length} of {errorCount}</span>
            {errorCount > 0 && (
              <CopyButton
                text={filtered.map(formatAsMarkdown).join('\n\n---\n\n')}
                label="Copy filtered as Markdown"
              />
            )}
          </div>
        </div>
      )}
    </>
  )
}
