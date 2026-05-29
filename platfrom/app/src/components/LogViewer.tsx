/**
 * LogViewer — terminal-style line viewer with level filtering, search,
 * auto-follow (sticks to bottom on new lines unless user scrolls up),
 * and one-click copy.
 *
 * Lines are passed in as props; the parent decides whether they come
 * from a static fetch, server-sent events, or websocket. Keeping the
 * transport out of the viewer means the same component is used for
 * deployment build logs, runtime logs, webhook delivery logs, and
 * orchestrator audit logs.
 */
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

export type LogLevel = 'info' | 'warn' | 'error' | 'debug'

export interface LogLine {
  ts: string
  level: LogLevel
  source?: string
  message: string
}

const LEVEL_COLOR: Record<LogLevel, string> = {
  info:  'var(--status-info)',
  warn:  'var(--status-warning)',
  error: 'var(--status-danger)',
  debug: 'var(--status-muted)',
}

export function LogViewer({
  lines,
  height = 480,
  emptyState = 'No log output yet.',
}: {
  lines: LogLine[]
  height?: number
  emptyState?: string
}) {
  const [query, setQuery] = useState('')
  const [levels, setLevels] = useState<Record<LogLevel, boolean>>({ info: true, warn: true, error: true, debug: false })
  const [follow, setFollow] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return lines.filter((l) => {
      if (!levels[l.level]) return false
      if (q && !l.message.toLowerCase().includes(q) && !(l.source ?? '').toLowerCase().includes(q)) return false
      return true
    })
  }, [lines, query, levels])

  useEffect(() => {
    if (!follow) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [filtered, follow])

  function copyAll() {
    const text = filtered.map((l) => `[${l.ts}] ${l.level.toUpperCase()} ${l.source ?? ''} ${l.message}`).join('\n')
    navigator.clipboard.writeText(text).catch(() => {})
  }

  return (
    <div className="rounded-xl border border-foreground/10 overflow-hidden bg-[#0a0a0a] text-zinc-200">
      <div className="flex items-center gap-3 px-3 py-2 border-b border-white/10 bg-[#111111]">
        <div className="flex items-center gap-1">
          {(['info', 'warn', 'error', 'debug'] as LogLevel[]).map((lv) => (
            <button
              key={lv}
              onClick={() => setLevels((s) => ({ ...s, [lv]: !s[lv] }))}
              className={`text-[10px] uppercase tracking-wider px-2 h-6 rounded-md border transition-colors ${
                levels[lv] ? 'border-white/30 text-white' : 'border-white/10 text-white/35'
              }`}
              style={levels[lv] ? { boxShadow: `inset 0 -2px 0 ${LEVEL_COLOR[lv]}` } : undefined}
            >
              {lv}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter logs…"
          className="flex-1 h-7 px-2 rounded-md bg-black/50 border border-white/10 text-[12px] text-white placeholder:text-white/30 focus:outline-none focus:border-white/30"
        />
        <label className="text-[10px] uppercase tracking-wider text-white/60 flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="accent-white" />
          Follow
        </label>
        <button
          onClick={copyAll}
          className="text-[10px] uppercase tracking-wider px-2 h-6 rounded-md border border-white/10 text-white/70 hover:text-white hover:border-white/30"
        >
          Copy
        </button>
      </div>
      <div
        ref={scrollRef}
        className="overflow-auto mono text-[12px] leading-relaxed"
        style={{ height }}
        onScroll={(e) => {
          const el = e.currentTarget
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 12
          setFollow(atBottom)
        }}
      >
        {filtered.length === 0 ? (
          <div className="p-6 text-white/40 text-[12px]">{emptyState}</div>
        ) : (
          <ul className="row-divider">
            {filtered.map((l, i) => (
              <li key={i} className="grid grid-cols-[110px_60px_1fr] gap-3 px-3 py-1.5 hover:bg-white/[0.03]">
                <span className="text-white/40">{l.ts.slice(11, 23)}</span>
                <span style={{ color: LEVEL_COLOR[l.level] }} className="uppercase text-[10px] tracking-wider self-center">
                  {l.level}
                </span>
                <span className="text-white/85">
                  {l.source && <span className="text-white/40 mr-2">[{l.source}]</span>}
                  {l.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
