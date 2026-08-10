'use client'

import React from 'react'
import { Bot, User as UserIcon, RotateCw, Check, CheckCheck, AlertTriangle, Send, Sparkles } from 'lucide-react'

/**
 * ConversationThread — right pane of the inbox.
 *
 * Top: conversation header with assignee, stage, priority,
 * intent badge, agent toggle.
 * Middle: message thread, scrolled to bottom.
 * Bottom: composer — supports plain text, with agent-drafted
 *         messages floating above as a suggested reply chip the
 *         user can Send / Edit / Replace.
 */
interface Props {
  conversation: any | null
  messages: any[]
  /** Agent draft awaiting approval — shows above the composer. */
  pendingDraft: any | null
  /**
   * Per-kind extras the host can mount. Lets WhatsApp slot in its
   * <WindowBadge/> and <TemplatePicker/> without this component
   * taking a hard dep on the WhatsApp submodule. Same hook lets
   * Instagram / Telegram slot their own pickers later.
   *
   *   headerBadges      — extra pills shown in the conversation
   *                       header (window timer, etc.)
   *   composerOverlay   — node mounted ABOVE the composer
   *                       (template picker, quick-reply selector)
   *   composerExtras    — small buttons mounted INSIDE the composer
   *                       row (attach, emoji, template trigger)
   *
   * Hosts that don't pass these get the plain inbox.
   */
  channelExtras?: {
    headerBadges?: React.ReactNode
    composerOverlay?: React.ReactNode
    composerExtras?: React.ReactNode
  }
  onSend: (body: string, opts?: { skipApproval?: boolean; metadata?: Record<string, unknown> }) => Promise<void>
  onApproveDraft: () => Promise<void>
  onEditDraft: (body: string) => Promise<void>
  onAssign: (userId: string | null) => Promise<void>
  onChangeStage: (stage: string) => Promise<void>
  onRetry: (messageId: string) => Promise<void>
}

export const ConversationThread: React.FC<Props> = ({
  conversation, channelExtras, messages, pendingDraft,
  onSend, onApproveDraft, onEditDraft, onAssign, onChangeStage, onRetry,
}) => {
  const [text, setText] = React.useState('')
  const [draftText, setDraftText] = React.useState('')
  const [editingDraft, setEditingDraft] = React.useState(false)
  const threadRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight
  }, [messages.length, pendingDraft?.id])

  React.useEffect(() => {
    setDraftText(pendingDraft?.body ?? '')
    setEditingDraft(false)
  }, [pendingDraft?.id])

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center text-foreground/40 text-sm">
        Select a conversation to start.
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background">
      <header className="flex items-center gap-2 px-4 py-2 border-b border-foreground/[0.06]">
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-semibold text-foreground/85 truncate">{conversation.title}</div>
          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-foreground/55">
            <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5">
              {conversation.stage}
            </span>
            {conversation.priority && conversation.priority !== 'normal' && (
              <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5">{conversation.priority}</span>
            )}
            {conversation.intent && (
              <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5">{conversation.intent}</span>
            )}
            {/* Kind-specific badges — WhatsApp's <WindowBadge/>,
                Instagram's broadcast-eligibility, etc. Host wires
                whichever apply via channelExtras.headerBadges. */}
            {channelExtras?.headerBadges}
          </div>
        </div>
        <select
          value={conversation.stage}
          onChange={(e) => onChangeStage(e.target.value)}
          className="text-[11px] bg-foreground/[0.05] rounded-md px-2 py-1 border border-transparent hover:bg-background hover:border-foreground/15"
        >
          {['new','open','pending','snoozed','resolved'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </header>

      <div ref={threadRef} className="flex-1 min-h-0 overflow-auto px-4 py-3 space-y-3">
        {messages.map((m) => (
          <Bubble key={m.id} message={m} onRetry={() => onRetry(m.id)} />
        ))}
      </div>

      {pendingDraft && (
        <div className="border-t border-foreground/[0.06] px-4 py-2.5 bg-foreground/[0.025]">
          <div className="flex items-center gap-1.5 text-[10.5px] text-foreground/55 mb-1">
            <Sparkles className="h-3 w-3" /> Agent draft · awaiting approval
          </div>
          {editingDraft ? (
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={3}
              className="w-full px-2.5 py-1.5 text-sm rounded-md bg-background border border-foreground/15 focus:outline-none"
            />
          ) : (
            <div className="text-sm text-foreground/85 whitespace-pre-wrap">{draftText}</div>
          )}
          <div className="mt-1.5 flex items-center gap-1.5">
            {editingDraft ? (
              <button
                type="button"
                onClick={async () => { await onEditDraft(draftText); setEditingDraft(false) }}
                className="h-7 px-3 rounded-md bg-foreground text-background text-[11.5px] font-medium"
              >
                Save & approve
              </button>
            ) : (
              <button
                type="button"
                onClick={onApproveDraft}
                className="h-7 px-3 rounded-md bg-foreground text-background text-[11.5px] font-medium"
              >
                Send
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingDraft((v) => !v)}
              className="h-7 px-3 rounded-md text-[11.5px] text-foreground/65 hover:text-foreground hover:bg-foreground/[0.06]"
            >
              {editingDraft ? 'Cancel' : 'Edit'}
            </button>
          </div>
        </div>
      )}

      {/* Kind-specific overlay — template picker (WhatsApp),
          quick replies, etc. Mounted ABOVE the composer so it
          floats over the textarea like a popover without
          repositioning. */}
      {channelExtras?.composerOverlay && (
        <div className="border-t border-foreground/[0.06] px-3 pt-2.5 pb-1">
          {channelExtras.composerOverlay}
        </div>
      )}

      <div className="border-t border-foreground/[0.06] p-3 flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              if (text.trim()) {
                void onSend(text).then(() => setText(''))
              }
            }
          }}
          placeholder="Type a reply…"
          rows={2}
          className="flex-1 px-3 py-2 text-sm rounded-md bg-foreground/[0.04] border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none resize-none"
        />
        {channelExtras?.composerExtras}
        <button
          type="button"
          onClick={() => { if (text.trim()) void onSend(text).then(() => setText('')) }}
          className="h-9 px-3 rounded-md bg-foreground text-background text-[12px] font-medium inline-flex items-center gap-1.5 hover:opacity-90"
        >
          <Send className="h-3 w-3" />
          Send
        </button>
      </div>
    </div>
  )
}

const Bubble: React.FC<{ message: any; onRetry: () => void }> = ({ message, onRetry }) => {
  const isOutbound = message.direction === 'out'
  const isAgent = message.authorType === 'agent'
  const isFailed = message.status === 'failed'
  return (
    <div className={`flex gap-2 ${isOutbound ? 'flex-row-reverse' : ''}`}>
      <Avatar authorType={message.authorType} />
      <div className={`max-w-[75%] ${isOutbound ? 'items-end flex flex-col' : ''}`}>
        <div className={[
          'inline-block rounded-2xl px-3 py-1.5 text-sm leading-snug whitespace-pre-wrap',
          isOutbound
            ? (isAgent ? 'bg-violet-500/10 text-foreground' : 'bg-foreground text-background')
            : 'bg-foreground/[0.06] text-foreground',
          isFailed ? 'border border-red-500/60' : '',
        ].join(' ')}>
          {message.body || <span className="opacity-50">(no text)</span>}
        </div>
        <div className="flex items-center gap-1 mt-0.5 text-[10px] text-foreground/45">
          {message.authorDisplay && <span>{message.authorDisplay}</span>}
          {message.sentAt && <span>· {new Date(message.sentAt).toLocaleTimeString()}</span>}
          {isOutbound && message.status === 'sent' && <Check className="h-2.5 w-2.5" />}
          {isOutbound && message.status === 'delivered' && <CheckCheck className="h-2.5 w-2.5" />}
          {isOutbound && message.status === 'read' && <CheckCheck className="h-2.5 w-2.5 text-sky-500" />}
          {isFailed && (
            <button type="button" onClick={onRetry} className="inline-flex items-center gap-0.5 text-red-600 hover:underline">
              <AlertTriangle className="h-2.5 w-2.5" /> retry
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const Avatar: React.FC<{ authorType: string }> = ({ authorType }) => {
  const Icon = authorType === 'agent' ? Bot : authorType === 'system' ? RotateCw : UserIcon
  const color = authorType === 'agent' ? 'bg-violet-500/15 text-violet-600'
              : authorType === 'system' ? 'bg-foreground/10 text-foreground/65'
              : 'bg-foreground/[0.06] text-foreground/65'
  return (
    <span className={`h-6 w-6 rounded-md shrink-0 inline-flex items-center justify-center ${color}`}>
      <Icon className="h-3 w-3" />
    </span>
  )
}
