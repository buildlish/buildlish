import React, { useEffect, useRef, useState } from 'react'
import { Send, Sparkles, Loader2 } from 'lucide-react'
import { useToken, useCurrentUser } from '@/core/AppContext'

/**
 * OnboardingChat — minimal chat UI that talks to /api/onboarding.
 *
 * Flow:
 *   1. On mount, POST /api/onboarding/sessions to create a session +
 *      an empty BusinessProfile.
 *   2. Each user turn → POST /api/onboarding/sessions/:id/messages.
 *      Server runs BusinessConsultantAgent and streams back the
 *      assistant turn (text + any tool calls).
 *   3. When the server posts a `proposed_plan` block, we render a
 *      PlanCard inline so the user can click Approve or Edit.
 *   4. UI hints (highlight_ui / tour_start) are delivered through the
 *      socket.io room TourPlayer subscribes to — this component only
 *      cares about the conversation.
 *
 * Intentionally tiny on dependencies — uses fetch + a single message
 * list. The richer assistant panel (with tool-call blocks, artifacts,
 * approval cards) lives in modules/ai/components/AssistantPanel; this
 * is the *first-run* consultant view that runs before the rest of the
 * shell is even configured.
 */

interface Message {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  /** Optional structured blocks (plan card, recipe list, etc.). */
  blocks?: Array<{ kind: string; data: any }>
  pending?: boolean
  createdAt?: string
}

interface SessionInfo {
  sessionId: string
  profileId: string
}

export const OnboardingChat: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  const token = useToken() || ''
  const user = useCurrentUser()
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // ── Boot a session ───────────────────────────────────────────────
  useEffect(() => {
    if (!token || session) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/onboarding/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            profileName: user?.displayName
              ? `${user.displayName}'s business`
              : 'New business',
          }),
        })
        if (!res.ok) throw new Error(`session create failed: ${res.status}`)
        const json = await res.json()
        if (cancelled) return
        const sess: SessionInfo = {
          sessionId: json?.data?.sessionId || json?.sessionId,
          profileId: json?.data?.profileId || json?.profileId,
        }
        setSession(sess)
        // Seed the greeting locally so the user has something to read
        // before the first agent turn arrives.
        setMessages([
          {
            id: 'greeting',
            role: 'assistant',
            content:
              user?.displayName
                ? `Welcome, ${user.displayName}. I'm your Buildlish consultant — tell me what kind of business you run, and I'll set up a tailored workspace in a few minutes.`
                : "Welcome. I'm your Buildlish consultant — tell me what kind of business you run, and I'll set up a tailored workspace in a few minutes.",
          },
        ])
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'failed to start session')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, user, session])

  // ── Autoscroll to bottom on new messages ─────────────────────────
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, sending])

  // ── Send a turn ─────────────────────────────────────────────────
  const send = async () => {
    const text = input.trim()
    if (!text || !session || sending) return
    setInput('')
    setSending(true)
    setError(null)

    const userTurn: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    }
    const pendingTurn: Message = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      content: '',
      pending: true,
    }
    setMessages((m) => [...m, userTurn, pendingTurn])

    try {
      const res = await fetch(
        `/api/onboarding/sessions/${encodeURIComponent(session.sessionId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: text }),
        },
      )
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      const json = await res.json()
      const reply = json?.data || json
      setMessages((m) => {
        const out = m.filter((x) => x.id !== pendingTurn.id)
        out.push({
          id: reply?.id || pendingTurn.id,
          role: 'assistant',
          content: reply?.content || reply?.text || '...',
          blocks: reply?.blocks,
          createdAt: reply?.createdAt,
        })
        return out
      })
      // Plan-applied turns return a `done: true` signal — close the
      // chat so the shell can hand off to the guide.
      if (reply?.done && onComplete) onComplete()
    } catch (e: any) {
      setError(e?.message || 'send failed')
      setMessages((m) => m.filter((x) => x.id !== pendingTurn.id))
    } finally {
      setSending(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 border-b px-6 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold">Buildlish Consultant</div>
          <div className="text-xs text-muted-foreground">
            Setting up your tailored workspace
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.map((m) => (
          <MessageBubble key={m.id} msg={m} />
        ))}
        {error && (
          <div className="text-xs text-destructive bg-destructive/10 rounded-md px-3 py-2">
            {error}
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="border-t px-6 py-3 flex items-end gap-3"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={
            session
              ? 'Tell me about your business…'
              : 'Connecting…'
          }
          disabled={!session || sending}
          rows={2}
          className="flex-1 resize-none rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={!session || sending || !input.trim()}
          className="rounded-md bg-primary text-primary-foreground p-2 disabled:opacity-50"
          aria-label="Send"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  )
}

const MessageBubble: React.FC<{ msg: Message }> = ({ msg }) => {
  if (msg.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-4 py-2 text-sm whitespace-pre-wrap">
          {msg.content}
        </div>
      </div>
    )
  }
  return (
    <div className="flex justify-start gap-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-1">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <div className="max-w-[80%] space-y-2">
        <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2 text-sm whitespace-pre-wrap">
          {msg.pending ? (
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Thinking…
            </span>
          ) : (
            msg.content
          )}
        </div>
        {msg.blocks?.map((b, i) => <BlockRenderer key={i} block={b} />)}
      </div>
    </div>
  )
}

/**
 * Renders structured blocks returned alongside an assistant message.
 * `recipe_list`, `proposed_plan`, `localization_card` etc. — extend
 * with new kinds as the agent learns to emit them.
 */
const BlockRenderer: React.FC<{ block: { kind: string; data: any } }> = ({ block }) => {
  switch (block.kind) {
    case 'recipe_list':
      return (
        <div className="rounded-lg border bg-card p-3 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Best fits for you
          </div>
          {(block.data?.recipes || []).map((r: any) => (
            <div
              key={r.id || r.code}
              className="flex items-start gap-3 rounded-md border p-2"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary text-xs font-semibold">
                {r.matchScore ?? '–'}%
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium">{r.name}</div>
                <div className="text-xs text-muted-foreground">{r.description}</div>
              </div>
            </div>
          ))}
        </div>
      )
    case 'proposed_plan':
      return (
        <div className="rounded-lg border-2 border-primary/40 bg-primary/5 p-3 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-primary">
            Proposed plan
          </div>
          <div className="text-sm">{block.data?.summary || 'See details below.'}</div>
          <div className="text-xs text-muted-foreground">
            {block.data?.stepsTotal} step(s) ·{' '}
            {Object.entries(block.data?.stepsByKind || {})
              .map(([k, n]) => `${n} ${k}`)
              .join(' · ')}
          </div>
        </div>
      )
    case 'localization_card':
      return (
        <div className="rounded-lg border bg-card p-3 text-xs">
          <span className="font-semibold">{block.data?.countryName}</span>
          {' · '}
          {block.data?.currency}
          {' · '}
          VAT {Math.round((block.data?.vatRate || 0) * 100)}%
          {block.data?.einvoicingScheme ? ` · ${block.data.einvoicingScheme}` : ''}
        </div>
      )
    default:
      return null
  }
}
