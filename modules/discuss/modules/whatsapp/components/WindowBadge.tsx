'use client'

import React from 'react'
import { Clock, Lock } from 'lucide-react'

/**
 * WindowBadge — small status pill shown next to the conversation
 * header when the channel kind is 'whatsapp'.
 *
 * Polls `/api/v1/wa_conversation_windows?conversationId=…` every
 * 30s and renders one of three states:
 *
 *   open + > 4h     → "Window: 5h 12m left" (gray)
 *   open + < 4h     → "Window: 1h 22m left" (amber)
 *   closed / none   → "Template required"   (red, with Lock icon)
 *
 * Click → opens the TemplatePicker even if the user hasn't tried
 * to send yet, so they can prepare a template-based reply in
 * advance.
 */
interface Props {
  conversationId: string
  onTemplateRequired?: () => void
}

export const WindowBadge: React.FC<Props> = ({ conversationId, onTemplateRequired }) => {
  const [state, setState] = React.useState<'open' | 'closing_soon' | 'closed' | 'none'>('none')
  const [label, setLabel] = React.useState('')

  React.useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      try {
        const res = await fetch(
          `/api/v1/wa_conversation_windows?conversationId=${encodeURIComponent(conversationId)}&limit=1`,
          { headers: authHeaders() },
        )
        if (!res.ok) throw new Error('fetch failed')
        const list = await res.json()
        if (cancelled) return
        const row = Array.isArray(list?.records) ? list.records[0]
                   : Array.isArray(list) ? list[0] : null
        if (!row || !row.expiresAt) {
          setState('none')
          setLabel('Never messaged us')
          return
        }
        const msLeft = Date.parse(row.expiresAt) - Date.now()
        if (msLeft <= 0) {
          setState('closed')
          setLabel('Template required')
        } else if (msLeft < 4 * 3_600_000) {
          setState('closing_soon')
          setLabel(formatLeft(msLeft))
        } else {
          setState('open')
          setLabel(formatLeft(msLeft))
        }
      } catch {
        if (!cancelled) { setState('none'); setLabel('') }
      }
    }
    refresh()
    const handle = setInterval(refresh, 30_000)
    return () => { cancelled = true; clearInterval(handle) }
  }, [conversationId])

  if (state === 'none' && !label) return null

  const color = state === 'open' ? 'text-foreground/55 bg-foreground/[0.05]'
              : state === 'closing_soon' ? 'text-amber-700 bg-amber-50'
              : 'text-red-700 bg-red-50'
  const Icon = state === 'closed' ? Lock : Clock

  return (
    <button
      type="button"
      onClick={state === 'closed' ? onTemplateRequired : undefined}
      className={[
        'inline-flex items-center gap-1 text-[10.5px] rounded-full px-2 py-0.5',
        color,
        state === 'closed' ? 'hover:opacity-80 cursor-pointer' : 'cursor-default',
      ].join(' ')}
    >
      <Icon className="h-2.5 w-2.5" />
      {label}
    </button>
  )
}

function formatLeft(ms: number): string {
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return `Window: ${h}h ${m}m left`
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
