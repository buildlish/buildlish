'use client'

import { useEffect, useRef, useState } from 'react'
import { User as UserIcon, Wrench, AlertTriangle, CheckCircle2, XCircle, ThumbsUp, ThumbsDown, Copy, Check, Bot, ChevronDown, ChevronRight } from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'
import { ApprovalCard } from './ApprovalCard'
import { WelcomeCard } from './WelcomeCard'
import { YahyaMark } from './YahyaMark'
import type { Turn, Block } from './protocol'

/**
 * ChatStream — the message history on the left side of the panel.
 * Scrolls itself to the bottom as new turns stream in. Each block
 * type gets a tailored renderer (text, tool call, tool result,
 * approval, error). Artifact blocks don't render inline — they're
 * sent to the ArtifactCanvas via useAssistant._setArtifact.
 */
export function ChatStream() {
  const { turns, streaming, attachedContext } = useAssistant()
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [turns, streaming])

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
      {attachedContext && (
        <div className="text-[11px] text-foreground/55 bg-foreground/[0.03] border border-foreground/[0.06] rounded-md px-3 py-2">
          Context · <span className="font-medium text-foreground/80">{attachedContext.label ?? attachedContext.id ?? attachedContext.kind}</span>
        </div>
      )}

      {turns.length === 0 && <WelcomeCard />}
      {turns.map((turn) => (
        <TurnView key={turn.id} turn={turn} />
      ))}

      {streaming && (
        <div className="flex gap-2.5 text-sm text-foreground/55">
          <AssistantAvatar />
          <div className="flex items-center gap-1.5 pt-1">
            <span className="h-1.5 w-1.5 rounded-full bg-foreground/30 animate-pulse" />
            <span className="h-1.5 w-1.5 rounded-full bg-foreground/30 animate-pulse" style={{ animationDelay: '150ms' }} />
            <span className="h-1.5 w-1.5 rounded-full bg-foreground/30 animate-pulse" style={{ animationDelay: '300ms' }} />
          </div>
        </div>
      )}
    </div>
  )
}

function TurnView({ turn }: { turn: Turn }) {
  const isUser = turn.role === 'user'
  // Only show the feedback footer on COMPLETED assistant turns. Empty
  // / streaming turns don't need a thumbs row (nothing to grade yet).
  const showFeedback =
    !isUser && !turn.pending && turn.blocks.some((b) => b.type !== 'tool_call')
  return (
    <div className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
      {isUser ? <UserAvatar /> : <AssistantAvatar />}
      <div className={`flex-1 min-w-0 space-y-2 ${isUser ? 'flex flex-col items-end' : ''}`}>
        {turn.blocks.map((block, i) => (
          <BlockView key={i} block={block} isUser={isUser} />
        ))}
        {showFeedback && <TurnFeedback turn={turn} />}
      </div>
    </div>
  )
}

/**
 * TurnFeedback — tiny thumbs + copy row underneath each completed
 * assistant turn. Verdicts are POSTed to /api/ai/feedback and the
 * result writes a preference memory the next run will see.
 *
 * Stays out of the way visually (text-foreground/40, no border).
 * Only one verdict per turn; clicking the same button unsets it.
 */
function TurnFeedback({ turn }: { turn: Turn }) {
  const sendFeedback = useAssistant((s) => s.sendFeedback)
  const verdict = (turn as any).feedback as 'up' | 'down' | null | undefined
  const [copied, setCopied] = useState(false)

  const allText = turn.blocks
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
    .map((b) => b.text)
    .join('\n')

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(allText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard denied */ }
  }

  return (
    <div className="flex items-center gap-0.5 text-foreground/40 -mt-0.5">
      <FeedbackBtn
        active={verdict === 'up'}
        onClick={() => sendFeedback(turn.id, 'up')}
        label="Good response"
      >
        <ThumbsUp className="h-3 w-3" />
      </FeedbackBtn>
      <FeedbackBtn
        active={verdict === 'down'}
        onClick={() => sendFeedback(turn.id, 'down')}
        label="Bad response"
      >
        <ThumbsDown className="h-3 w-3" />
      </FeedbackBtn>
      {allText && (
        <FeedbackBtn active={false} onClick={handleCopy} label="Copy">
          {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
        </FeedbackBtn>
      )}
    </div>
  )
}

function FeedbackBtn({
  active, onClick, label, children,
}: { active: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={[
        'h-6 w-6 rounded inline-flex items-center justify-center transition-colors',
        active
          ? 'bg-foreground/[0.08] text-foreground/75'
          : 'hover:bg-foreground/[0.05] hover:text-foreground/65',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function BlockView({ block, isUser }: { block: Block; isUser: boolean }) {
  switch (block.type) {
    case 'text':
      return (
        <div className={`text-sm leading-relaxed max-w-[88%] ${
          isUser
            ? 'bg-foreground/[0.06] text-foreground rounded-2xl rounded-tr-md px-3.5 py-2'
            : 'text-foreground/85'
        }`}>
          {block.text}
        </div>
      )
    case 'tool_call':
      return (
        <div className="inline-flex items-center gap-2 text-[11px] text-foreground/65 bg-foreground/[0.04] border border-foreground/[0.06] rounded-md px-2 py-1 font-mono">
          <Wrench className="h-3 w-3" />
          {block.tool}
          {block.durationMs ? <span className="text-foreground/40">· {block.durationMs}ms</span> : <span className="animate-pulse">…</span>}
        </div>
      )
    case 'tool_result':
      return (
        <div className={`inline-flex items-center gap-2 text-[11px] rounded-md px-2 py-1 ${
          block.ok ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'
        }`}>
          {block.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
          {block.summary ?? (block.ok ? 'Done' : block.error)}
        </div>
      )
    case 'approval':
      return <ApprovalCard block={block} />
    case 'error':
      return (
        <div className="inline-flex items-center gap-2 text-[12px] text-red-700 bg-red-50 border border-red-100 rounded-md px-2.5 py-1.5">
          <AlertTriangle className="h-3.5 w-3.5" />
          {block.message}
        </div>
      )
    case 'artifact':
      // Artifacts render in the canvas, not inline. Show a tiny
      // affordance that something opened on the right.
      return (
        <div className="text-[11px] text-foreground/55">
          Opened <span className="font-medium text-foreground/80">{block.title ?? block.kind}</span> on the right →
        </div>
      )
    case 'subagent':
      return <SubagentRow block={block} />
    default:
      return null
  }
}

/**
 * SubagentRow — collapsible card for an orchestrator hand-off. Shows
 * the agent name, status, duration, and (when expanded) the nested
 * tool calls observed during the sub-agent's run.
 *
 * Status colours: gradient pill while running, emerald check when
 * done, red dot on error. Click-to-toggle just the trace section so
 * the row stays compact in long conversations.
 */
function SubagentRow({ block }: { block: any }) {
  const [open, setOpen] = useState(false)
  const status = block.status as 'started' | 'streaming' | 'done' | 'error'
  const trace: Array<{ tool?: string; summary?: string; ok?: boolean }> = block.trace ?? []

  return (
    <div className="rounded-lg border border-foreground/10 bg-foreground/[0.02] text-[12px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left"
      >
        <span
          className={[
            'h-5 w-5 rounded-md flex items-center justify-center shrink-0',
            status === 'done'
              ? 'bg-emerald-500/15 text-emerald-600'
              : status === 'error'
                ? 'bg-red-500/15 text-red-600'
                : 'text-white',
          ].join(' ')}
          style={
            status === 'done' || status === 'error'
              ? undefined
              : { background: 'linear-gradient(135deg, #FF6B5A, #818CF8)' }
          }
        >
          <Bot className="h-3 w-3" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-medium text-foreground/85 truncate">
            {block.agentName || block.agentCode}
          </div>
          {block.reason && (
            <div className="text-foreground/55 truncate text-[11px]">{block.reason}</div>
          )}
        </div>
        {block.durationMs != null && (
          <span className="text-foreground/40 text-[10px] tabular-nums">{block.durationMs}ms</span>
        )}
        {trace.length > 0 && (
          <span className="text-foreground/45 text-[10px]">{trace.length} step{trace.length === 1 ? '' : 's'}</span>
        )}
        {trace.length > 0 && (open
          ? <ChevronDown className="h-3 w-3 text-foreground/45" />
          : <ChevronRight className="h-3 w-3 text-foreground/45" />)}
      </button>
      {open && trace.length > 0 && (
        <div className="border-t border-foreground/[0.06] px-3 py-1.5 space-y-1">
          {trace.map((step, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[11px] text-foreground/65">
              <Wrench className="h-2.5 w-2.5 text-foreground/40" />
              <span className="font-mono">{step.tool || '—'}</span>
              {step.summary && (
                <span className="text-foreground/50 truncate">· {step.summary}</span>
              )}
              {step.ok === true && <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500 ms-auto" />}
              {step.ok === false && <XCircle className="h-2.5 w-2.5 text-red-500 ms-auto" />}
            </div>
          ))}
        </div>
      )}
      {block.result && (
        <div className="border-t border-foreground/[0.06] px-3 py-1.5 text-foreground/75 text-[11.5px]">
          {block.result}
        </div>
      )}
    </div>
  )
}

function AssistantAvatar() {
  return (
    <span className="h-6 w-6 rounded-md flex-shrink-0 flex items-center justify-center bg-background ring-1 ring-foreground/10">
      <YahyaMark size={16} />
    </span>
  )
}

function UserAvatar() {
  return (
    <span className="h-6 w-6 rounded-md flex-shrink-0 flex items-center justify-center bg-foreground/10 text-foreground/65">
      <UserIcon className="h-3 w-3" />
    </span>
  )
}
