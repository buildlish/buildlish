'use client'

import { useState } from 'react'

interface AIPanelProps {
  pageId: string
  projectId: string
  parentNodeId: string | null
  onComplete: (out: { persistedIds?: string[] }) => void | Promise<void>
}

export function AIPanel({ pageId, projectId, parentNodeId, onComplete }: AIPanelProps) {
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<HistoryItem[]>([])

  const generate = async () => {
    if (!prompt.trim() || busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/website/ai/generate-section', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, pageId, projectId, parentNodeId, persist: true }),
      })
      const json = await res.json()
      const item: HistoryItem = {
        prompt,
        ok: json?.success === true,
        generationId: json?.data?.generationId,
        persistedIds: json?.data?.persistedIds,
        message: json?.data?.error ?? (json?.success ? `Generated ${json?.data?.nodes?.length ?? 0} node(s)` : 'Generation failed'),
        ts: Date.now(),
      }
      setHistory((h) => [item, ...h].slice(0, 20))
      if (item.ok) await onComplete({ persistedIds: item.persistedIds })
      setPrompt('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: 12, borderBottom: '1px solid #1e293b' }}>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate()
          }}
          placeholder="Add a pricing section with 3 tiers…"
          style={{
            width: '100%',
            minHeight: 80,
            background: '#0f172a',
            border: '1px solid #1e293b',
            color: '#e2e8f0',
            padding: 8,
            borderRadius: 6,
            fontSize: 13,
            fontFamily: 'inherit',
            resize: 'vertical',
          }}
        />
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <button
            onClick={generate}
            disabled={busy || !prompt.trim()}
            style={{
              flex: 1,
              background: busy ? '#1e293b' : '#3b82f6',
              color: '#f8fafc',
              border: 'none',
              padding: '8px 14px',
              borderRadius: 6,
              cursor: busy ? 'wait' : 'pointer',
              fontWeight: 600,
              fontSize: 12,
            }}
          >
            {busy ? 'Generating…' : 'Generate (⌘↵)'}
          </button>
        </div>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
        <h3 style={{ margin: 0, marginBottom: 8, fontSize: 11, textTransform: 'uppercase', color: '#64748b', letterSpacing: 1 }}>
          History
        </h3>
        {history.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: 12 }}>No generations yet.</p>
        ) : (
          history.map((h) => (
            <div
              key={h.ts}
              style={{
                padding: 8,
                borderRadius: 4,
                background: '#0f172a',
                marginBottom: 8,
                fontSize: 12,
                borderLeft: `3px solid ${h.ok ? '#10b981' : '#dc2626'}`,
              }}
            >
              <div style={{ color: '#cbd5e1', marginBottom: 4 }}>{h.prompt}</div>
              <div style={{ color: '#64748b', fontSize: 11 }}>{h.message}</div>
              {h.generationId ? <div style={{ color: '#475569', fontSize: 10, marginTop: 4 }}>{h.generationId}</div> : null}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

interface HistoryItem {
  prompt: string
  ok: boolean
  generationId?: string
  persistedIds?: string[]
  message: string
  ts: number
}
