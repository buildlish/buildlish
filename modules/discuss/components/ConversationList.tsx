'use client'

import React from 'react'
import { Search, Circle } from 'lucide-react'

/**
 * ConversationList — middle pane of the inbox.
 *
 * Three sections by default:
 *   • Unassigned   — `assignedUserId IS NULL` AND `stage IN (new, open, pending)`
 *   • Mine         — assigned to me
 *   • Snoozed/Resolved (collapsed)
 *
 * The grouping is computed client-side from the flat list the
 * server returns — the server view is denormal, the UI is
 * structural. Lets the user retitle/reorder sections without a
 * backend change.
 *
 * Each row shows: title, last message excerpt, time, unread dot,
 * priority + intent badges. Click → onSelectConversation.
 */
interface ConversationListProps {
  conversations: any[]
  currentUserId?: string | null
  currentConversationId: string | null
  query: string
  stageFilter: string
  onQueryChange: (q: string) => void
  onStageFilterChange: (s: string) => void
  onSelectConversation: (id: string) => void
}

const STAGES = ['all', 'new', 'open', 'pending', 'snoozed', 'resolved'] as const

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations, currentUserId, currentConversationId,
  query, stageFilter, onQueryChange, onStageFilterChange, onSelectConversation,
}) => {
  const filtered = query
    ? conversations.filter((c) => (c.title || '').toLowerCase().includes(query.toLowerCase()))
    : conversations

  const unassigned = filtered.filter((c) => !c.assignedUserId && !['snoozed','resolved'].includes(c.stage))
  const mine = currentUserId
    ? filtered.filter((c) => c.assignedUserId === currentUserId && !['snoozed','resolved'].includes(c.stage))
    : []
  const others = filtered.filter((c) =>
    c.assignedUserId && c.assignedUserId !== currentUserId &&
    !['snoozed','resolved'].includes(c.stage),
  )
  const snoozed = filtered.filter((c) => c.stage === 'snoozed')
  const resolved = filtered.filter((c) => c.stage === 'resolved')

  return (
    <div className="w-80 shrink-0 border-r border-foreground/10 flex flex-col min-h-0 bg-background">
      <div className="p-3 space-y-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/40" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search conversations"
            className="w-full h-8 pl-8 pr-2 rounded-md bg-foreground/[0.05] text-xs placeholder:text-foreground/40 border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-0.5 overflow-auto">
          {STAGES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onStageFilterChange(s === 'all' ? '' : s)}
              className={[
                'text-[10.5px] uppercase tracking-wider px-2 h-6 rounded-full whitespace-nowrap',
                (stageFilter || 'all') === s
                  ? 'bg-foreground/[0.1] text-foreground'
                  : 'text-foreground/50 hover:text-foreground/75 hover:bg-foreground/[0.04]',
              ].join(' ')}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <Section title="Unassigned" rows={unassigned} currentId={currentConversationId} onSelect={onSelectConversation} />
        <Section title="Mine"       rows={mine}       currentId={currentConversationId} onSelect={onSelectConversation} />
        <Section title="Others"     rows={others}     currentId={currentConversationId} onSelect={onSelectConversation} collapsed />
        <Section title="Snoozed"    rows={snoozed}    currentId={currentConversationId} onSelect={onSelectConversation} collapsed />
        <Section title="Resolved"   rows={resolved}   currentId={currentConversationId} onSelect={onSelectConversation} collapsed />
      </div>
    </div>
  )
}

const Section: React.FC<{
  title: string
  rows: any[]
  currentId: string | null
  onSelect: (id: string) => void
  collapsed?: boolean
}> = ({ title, rows, currentId, onSelect, collapsed }) => {
  const [open, setOpen] = React.useState(!collapsed)
  if (rows.length === 0 && collapsed) return null
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-1 px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold text-foreground/45 hover:text-foreground/70"
      >
        <span>{title}</span>
        <span className="ms-auto">{rows.length}</span>
      </button>
      {open && rows.map((c) => (
        <Row
          key={c.id}
          conversation={c}
          active={c.id === currentId}
          onClick={() => onSelect(c.id)}
        />
      ))}
    </div>
  )
}

const Row: React.FC<{
  conversation: any
  active: boolean
  onClick: () => void
}> = ({ conversation, active, onClick }) => {
  const unread = (conversation.unreadCount ?? 0) > 0
  const dt = conversation.lastMessageAt ? new Date(conversation.lastMessageAt) : null
  const stamp = dt ? formatRelative(dt) : ''
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'block w-full text-left px-3 py-2 border-l-2',
        active ? 'bg-foreground/[0.06] border-l-foreground/40' : 'border-l-transparent hover:bg-foreground/[0.03]',
      ].join(' ')}
    >
      <div className="flex items-center gap-1.5">
        {unread && <Circle className="h-1.5 w-1.5 fill-current text-sky-500" />}
        <span className={`text-[12.5px] truncate flex-1 ${unread ? 'font-semibold text-foreground' : 'text-foreground/80'}`}>
          {conversation.title || 'Untitled'}
        </span>
        <span className="text-[10px] text-foreground/40 tabular-nums">{stamp}</span>
      </div>
      {conversation.intent && (
        <div className="mt-0.5 text-[10px] text-foreground/55">{conversation.intent}</div>
      )}
    </button>
  )
}

function formatRelative(d: Date): string {
  const diff = Date.now() - d.getTime()
  if (diff < 60_000) return 'now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d`
  return d.toLocaleDateString()
}
