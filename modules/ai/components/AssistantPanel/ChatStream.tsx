'use client'

import { useEffect, useRef } from 'react'
import { User as UserIcon, Wrench, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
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
  return (
    <div className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
      {isUser ? <UserAvatar /> : <AssistantAvatar />}
      <div className={`flex-1 min-w-0 space-y-2 ${isUser ? 'flex flex-col items-end' : ''}`}>
        {turn.blocks.map((block, i) => (
          <BlockView key={i} block={block} isUser={isUser} />
        ))}
      </div>
    </div>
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
    default:
      return null
  }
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
