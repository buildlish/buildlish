import React, { useRef, useState, useEffect } from 'react'
// Import from the slim mosaic subpath, NOT the full @buildlish/core
// barrel. The barrel re-exports server-only modules (database/queue/
// addon-loader) which would drag pg, redis, fs into the client bundle
// and crash the browser with "Buffer is not defined".
import { type MosaicAction, type MosaicMessage, parseMosaic } from '@buildlish/core/mosaic'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { Bot, Loader2, Send, Sparkles, User as UserIcon } from 'lucide-react'
import { MosaicMessageRenderer, type MosaicActionContext } from './MosaicBlockRenderer'
import { cn } from '@/lib/utils'

/**
 * ComposerChat — AI chat where the assistant responds with live Mosaic UI.
 *
 *   <ComposerChat token={token} endpoint="/api/ai/compose" />
 *
 * Backend contract: `POST {endpoint}` with `{ prompt, history }` returns
 * EITHER a plain string (treated as a text message), a `MosaicMessage`
 * JSON, or an SSE/NDJSON stream of partial Mosaic messages with the same
 * `streamId` (the last one wins).
 *
 * Tool calls returned by Mosaic actions are sent back via the same
 * endpoint with `{ toolCall, history }` so the AI can chain.
 */

interface Turn {
  id: string
  role: 'user' | 'assistant'
  /** Plain user text OR assistant Mosaic message. */
  text?: string
  message?: MosaicMessage
}

interface ComposerChatProps {
  token: string
  endpoint?: string
  /** Initial system prompt or greeting Mosaic message. */
  greeting?: MosaicMessage | string
  /** Optional starter prompts shown above the input box. */
  starters?: string[]
  /** Override the default action handler. */
  onAction?: (action: MosaicAction, ctx: MosaicActionContext) => void | Promise<void>
  /** Show the chat in compact (panel) mode vs full-screen. */
  compact?: boolean
}

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export const ComposerChat: React.FC<ComposerChatProps> = ({
  token, endpoint = '/api/ai/compose', greeting, starters, onAction, compact,
}) => {
  const [turns, setTurns] = useState<Turn[]>(() => {
    if (!greeting) return []
    const t: Turn = { id: uid(), role: 'assistant' }
    if (typeof greeting === 'string') t.text = greeting
    else t.message = greeting
    return [t]
  })
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [turns.length, pending])

  const send = async (prompt: string) => {
    if (!prompt.trim() || pending) return
    const userTurn: Turn = { id: uid(), role: 'user', text: prompt }
    setTurns((prev) => [...prev, userTurn])
    setInput('')
    setPending(true)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          history: [...turns, userTurn].map((t) => ({
            role: t.role,
            content: t.text || (t.message ? JSON.stringify(t.message) : ''),
          })),
        }),
      })
      const contentType = res.headers.get('content-type') || ''
      let raw: string
      if (contentType.includes('text/event-stream')) {
        // Simple SSE collector — concatenate all `data:` lines, last full
        // Mosaic message wins. A future enhancement could render
        // intermediate partial messages.
        const reader = res.body!.getReader()
        const dec = new TextDecoder()
        let buf = ''
        let last = ''
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          const lines = buf.split('\n')
          buf = lines.pop() || ''
          for (const line of lines) {
            if (line.startsWith('data:')) last = line.slice(5).trim()
          }
        }
        raw = last
      } else {
        raw = await res.text()
      }
      const message = parseMosaic(raw)
      setTurns((prev) => [...prev, { id: uid(), role: 'assistant', message }])
    } catch (err: any) {
      setTurns((prev) => [...prev, {
        id: uid(),
        role: 'assistant',
        message: {
          type: 'mosaic.message',
          version: '0.1',
          blocks: [{ type: 'alert', variant: 'error', title: 'Composer failed', message: err?.message || String(err) }],
        },
      }])
    } finally {
      setPending(false)
    }
  }

  // Default action handler forwards tool calls back to the endpoint, so the
  // AI can chain. Mutations / navigates use MosaicMessageRenderer defaults.
  const handleAction = async (action: MosaicAction, ctx: MosaicActionContext) => {
    if (onAction) return onAction(action, ctx)
    if (action.kind === 'tool') {
      setPending(true)
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            toolCall: { name: action.tool, args: { ...action.passthrough, ...ctx.values } },
            history: turns.map((t) => ({ role: t.role, content: t.text || JSON.stringify(t.message) })),
          }),
        })
        const message = parseMosaic(await res.text())
        setTurns((prev) => [...prev, { id: uid(), role: 'assistant', message }])
      } finally {
        setPending(false)
      }
    }
    // mutation/navigate/emit fall through to MosaicMessageRenderer defaults
  }

  return (
    <div className={cn('flex flex-col', compact ? 'h-[600px] max-h-[80vh]' : 'h-full')}>
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-3 py-2 shrink-0">
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">Composer</span>
        <span className="text-[10px] text-muted-foreground ms-auto">Powered by Mosaic</span>
      </div>

      {/* Conversation */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-4">
        {turns.length === 0 && (
          <div className="text-center text-sm text-muted-foreground py-12 space-y-3">
            <Sparkles className="h-10 w-10 mx-auto opacity-30" />
            <p>Ask anything. The assistant responds with live interfaces, not just text.</p>
          </div>
        )}
        {turns.map((turn) => (
          <TurnView key={turn.id} turn={turn} token={token} onAction={handleAction} />
        ))}
        {pending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Composing...</span>
          </div>
        )}
      </div>

      {/* Starter chips */}
      {turns.length === 0 && starters && starters.length > 0 && (
        <div className="px-3 pb-2 flex flex-wrap gap-2 shrink-0">
          {starters.map((s, i) => (
            <Button key={i} variant="outline" size="sm" className="text-xs h-7" onClick={() => send(s)}>{s}</Button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="border-t p-2 flex gap-2 items-end shrink-0 bg-background">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send(input)
            }
          }}
          placeholder="Ask anything — try 'show me overdue invoices'..."
          className="min-h-[40px] max-h-32 resize-none text-sm flex-1"
          disabled={pending}
        />
        <Button onClick={() => send(input)} disabled={pending || !input.trim()} size="icon" className="h-10 w-10 shrink-0">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

const TurnView: React.FC<{
  turn: Turn
  token: string
  onAction: (a: MosaicAction, c: MosaicActionContext) => void
}> = ({ turn, token, onAction }) => {
  const isUser = turn.role === 'user'
  return (
    <div className={cn('flex gap-3 items-start', isUser && 'flex-row-reverse')}>
      <Avatar className="h-7 w-7 shrink-0">
        <AvatarFallback className={cn('text-[10px]', isUser ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
          {isUser ? <UserIcon className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
        </AvatarFallback>
      </Avatar>
      <div className={cn('max-w-[min(85%,calc(100%-3rem))] min-w-0', isUser && 'items-end')}>
        {isUser ? (
          <Card className="px-3 py-2 inline-block bg-primary text-primary-foreground">
            <p className="text-sm whitespace-pre-wrap">{turn.text}</p>
          </Card>
        ) : turn.message ? (
          <MosaicMessageRenderer message={turn.message} token={token} onAction={onAction} />
        ) : (
          <Card className="px-3 py-2 inline-block">
            <p className="text-sm whitespace-pre-wrap">{turn.text}</p>
          </Card>
        )}
      </div>
    </div>
  )
}
