'use client'

import React from 'react'
import { Plus, MessageSquare, Trash2, Search, ArrowUpRight, Target, X } from 'lucide-react'
import { useAssistant } from '@buildlish/module-ai/client'

/**
 * ConversationSidebar — left rail showing the user's chat history.
 *
 * Backed by the persisted `conversations` array on `useAssistant`. New
 * chat clears the in-flight turns; selecting an old conversation
 * replays its turns; the trash icon on hover removes the entry.
 *
 * Designed to be passed into <YahyaChat sidebar={...} /> so any host
 * that wants a chat-with-history surface gets it for free, and surfaces
 * that don't (an embedded dialog, the docked Workspace panel) can skip
 * it without code paths diverging.
 *
 * Surfaces two cross-links via host callbacks (kept as props instead of
 * imported host stores so this stays a pure yahya-module component):
 *
 *   • `onViewAll`        — open the `yahya_conversations` model in the
 *                          admin shell. Lets power-users manage
 *                          conversations as records (filter, bulk
 *                          delete, export) rather than as chat threads.
 *   • `onNavigateContext` — invoked when the user clicks the "anchored
 *                           to" context label so the host can route
 *                           back to that view/record/route.
 *
 * Search input filters by title (case-insensitive substring). When the
 * list is short the filter is hidden to keep the rail clean.
 *
 * Width is fixed at 18rem on md+, collapses to icons-only style is
 * deliberately deferred — adding collapse needs an icon-only mode for
 * the rows too, which is a separate design pass.
 */
export interface ConversationSidebarProps {
  /** Host-provided navigation into the `yahya_conversations` admin
   *  view. Omit to hide the "View all" footer link. */
  onViewAll?: () => void
  /** Host-provided navigation back to a conversation's anchored
   *  context (view/record/route). Omit to make the context label
   *  non-clickable. */
  onNavigateContext?: (ctx: { kind: string; id?: string; label?: string }) => void
}

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  onViewAll,
  onNavigateContext,
}) => {
  const conversations = useAssistant((s) => s.conversations)
  const currentId = useAssistant((s) => s.currentConversationId)
  const attachedContext = useAssistant((s) => s.attachedContext)
  const newConversation = useAssistant((s) => s.newConversation)
  const loadConversation = useAssistant((s) => s.loadConversation)
  const deleteConversation = useAssistant((s) => s.deleteConversation)
  const attachContext = useAssistant((s) => s.attachContext)

  const [query, setQuery] = React.useState('')
  const trimmed = query.trim().toLowerCase()
  const visible = trimmed
    ? conversations.filter((c) => c.title.toLowerCase().includes(trimmed))
    : conversations

  return (
    <aside className="hidden md:flex w-72 shrink-0 border-r border-foreground/10 bg-foreground/[0.02] flex-col min-h-0">
      {/* New chat */}
      <div className="p-3">
        <button
          type="button"
          onClick={() => newConversation()}
          className="w-full inline-flex items-center justify-center gap-2 h-9 rounded-lg text-sm font-medium text-white shadow-sm hover:opacity-90 transition-opacity"
          style={{ background: 'linear-gradient(135deg, #D97757 0%, #C26B7A 55%, #9F6BC9 100%)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          New chat
        </button>
      </div>

      {/* Context anchor — shows what the current conversation is
          pinned to (view/record/route) and lets the user jump to it or
          clear it. Mirrors the same `attachedContext` the agent loop
          reads server-side, so what's displayed here is exactly what
          primes the model. */}
      {attachedContext && (
        <ContextAnchor
          ctx={attachedContext}
          onNavigate={onNavigateContext}
          onClear={() => attachContext(null)}
        />
      )}

      {/* Search */}
      {conversations.length > 4 && (
        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search history"
              className="w-full h-8 pl-8 pr-2 rounded-md bg-foreground/[0.05] text-xs placeholder:text-foreground/40 border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* List */}
      <div className="flex-1 min-h-0 overflow-auto px-2 pb-3 space-y-0.5">
        {visible.length === 0 ? (
          <EmptyState hasFilter={!!trimmed} />
        ) : (
          visible.map((c) => (
            <ConversationRow
              key={c.id}
              id={c.id}
              title={c.title}
              updatedAt={c.updatedAt}
              contextLabel={c.attachedContext?.label ?? c.attachedContext?.id ?? null}
              active={c.id === currentId}
              onOpen={() => loadConversation(c.id)}
              onDelete={() => deleteConversation(c.id)}
            />
          ))
        )}
      </div>

      {/* Footer — link to the yahya_conversations admin view so power
          users can manage history as records (filter, bulk delete,
          export). Renders only when the host wires `onViewAll`; the
          sidebar stays standalone for embeds that have no nav store. */}
      {onViewAll && (
        <div className="border-t border-foreground/[0.06] p-2">
          <button
            type="button"
            onClick={onViewAll}
            className="w-full inline-flex items-center justify-between gap-2 h-8 px-2.5 rounded-md text-[12px] text-foreground/65 hover:text-foreground hover:bg-foreground/[0.05] transition-colors"
          >
            <span>View all in admin</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </aside>
  )
}

// ── Context anchor ────────────────────────────────────────────────

interface ContextAnchorProps {
  ctx: { kind: string; id?: string; label?: string }
  onNavigate?: (ctx: { kind: string; id?: string; label?: string }) => void
  onClear: () => void
}

function ContextAnchor({ ctx, onNavigate, onClear }: ContextAnchorProps) {
  const label = ctx.label ?? ctx.id ?? ctx.kind
  const clickable = !!onNavigate
  return (
    <div className="mx-3 mb-2 rounded-lg border border-foreground/[0.08] bg-foreground/[0.02] p-2">
      <div className="flex items-center gap-1.5">
        <Target className="h-3 w-3 text-foreground/45 shrink-0" />
        <span className="text-[10px] uppercase tracking-wider text-foreground/45 font-semibold">
          Anchored to
        </span>
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear context"
          title="Clear context"
          className="ms-auto h-4 w-4 rounded flex items-center justify-center text-foreground/40 hover:text-foreground hover:bg-foreground/[0.06]"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      <button
        type="button"
        disabled={!clickable}
        onClick={() => onNavigate?.(ctx)}
        className={[
          'mt-1 w-full text-left text-[12.5px] font-medium text-foreground/80 truncate',
          clickable ? 'hover:text-foreground hover:underline cursor-pointer' : 'cursor-default',
        ].join(' ')}
        title={label}
      >
        {label}
      </button>
    </div>
  )
}

// ── Row ────────────────────────────────────────────────────────────

interface ConversationRowProps {
  id: string
  title: string
  updatedAt: string
  /** Per-conversation anchored context label (view/record). Rendered as
   *  a small pill so the list communicates "this thread was about X"
   *  at a glance — useful when the title is generic ("New conversation"). */
  contextLabel: string | null
  active: boolean
  onOpen: () => void
  onDelete: () => void
}

function ConversationRow({ title, updatedAt, contextLabel, active, onOpen, onDelete }: ConversationRowProps) {
  return (
    <div
      className={[
        'group relative flex items-start gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
        active
          ? 'bg-foreground/[0.08] text-foreground'
          : 'hover:bg-foreground/[0.04] text-foreground/75',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex-1 min-w-0 flex flex-col items-start gap-0.5 text-left"
        title={contextLabel ? `${title} · ${contextLabel}` : title}
      >
        <div className="flex w-full items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-foreground/45" />
          <span className="truncate flex-1">{title}</span>
          <span className="hidden lg:inline text-[10px] text-foreground/35 shrink-0">
            {formatRelativeTime(updatedAt)}
          </span>
        </div>
        {contextLabel && (
          <span className="ms-[22px] inline-flex items-center gap-1 text-[10px] text-foreground/45 max-w-full">
            <Target className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate">{contextLabel}</span>
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (confirm('Delete this conversation?')) onDelete()
        }}
        aria-label="Delete conversation"
        className="absolute right-1 top-1.5 hidden group-hover:flex h-6 w-6 items-center justify-center rounded text-foreground/45 hover:text-red-500 hover:bg-foreground/[0.06]"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  )
}

function EmptyState({ hasFilter }: { hasFilter: boolean }) {
  return (
    <div className="text-center text-[12px] text-foreground/45 px-3 py-8">
      {hasFilter ? 'No matching chats.' : 'No conversations yet. Start one above.'}
    </div>
  )
}

/**
 * Compact relative time — "just now", "5m", "3h", "2d", "Jun 1". Avoids
 * pulling date-fns just for the sidebar; the granularity here is fine
 * for a recency hint.
 */
function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diff = Math.max(0, now - then)
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'now'
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d`
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}
