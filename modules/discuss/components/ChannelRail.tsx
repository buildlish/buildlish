'use client'

import React from 'react'
import { MessageSquare, Mail, Phone, Send, Hash, AtSign, Globe, MessageCircle, Inbox } from 'lucide-react'

/**
 * ChannelRail — left rail of the inbox. Groups channels by
 * external vs internal, shows unread counts, and lets the user
 * pick which channel to view.
 *
 * The optional "All" item at the top shows everything across
 * channels — useful for triage roles where the user wants one
 * stream regardless of source.
 */
interface ChannelRailProps {
  channels: any[]
  currentChannelId: string | null
  /** Per-channel unread count from the conversation list. */
  unreadByChannel?: Record<string, number>
  onSelectChannel: (id: string | null) => void
  onAddChannel?: () => void
}

const KIND_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  whatsapp: MessageCircle,
  slack: Hash,
  telegram: Send,
  instagram: AtSign,
  messenger: MessageSquare,
  email: Mail,
  sms: Phone,
  web_chat: Globe,
  internal_team: Hash,
  internal_dm: AtSign,
  custom: MessageSquare,
}

export const ChannelRail: React.FC<ChannelRailProps> = ({
  channels, currentChannelId, unreadByChannel, onSelectChannel, onAddChannel,
}) => {
  const external = channels.filter((c) => c.direction !== 'internal')
  const internal = channels.filter((c) => c.direction === 'internal')

  return (
    <aside className="w-60 shrink-0 border-r border-foreground/10 bg-foreground/[0.02] flex flex-col min-h-0">
      <div className="px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={() => onSelectChannel(null)}
          className={[
            'w-full flex items-center gap-2 px-2.5 h-8 rounded-md text-[12.5px]',
            currentChannelId === null ? 'bg-foreground/[0.08] text-foreground' : 'text-foreground/70 hover:text-foreground hover:bg-foreground/[0.05]',
          ].join(' ')}
        >
          <Inbox className="h-3.5 w-3.5" />
          <span className="font-medium">All inboxes</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-2 pb-2 space-y-3">
        <ChannelGroup
          title="External"
          channels={external}
          currentChannelId={currentChannelId}
          unreadByChannel={unreadByChannel}
          onSelectChannel={onSelectChannel}
        />
        <ChannelGroup
          title="Internal"
          channels={internal}
          currentChannelId={currentChannelId}
          unreadByChannel={unreadByChannel}
          onSelectChannel={onSelectChannel}
        />
      </div>

      {onAddChannel && (
        <button
          type="button"
          onClick={onAddChannel}
          className="m-3 inline-flex items-center justify-center gap-1.5 h-8 rounded-md border border-dashed border-foreground/15 text-[12px] text-foreground/65 hover:text-foreground hover:border-foreground/30 transition-colors"
        >
          + Add channel
        </button>
      )}
    </aside>
  )
}

const ChannelGroup: React.FC<{
  title: string
  channels: any[]
  currentChannelId: string | null
  unreadByChannel?: Record<string, number>
  onSelectChannel: (id: string) => void
}> = ({ title, channels, currentChannelId, unreadByChannel, onSelectChannel }) => {
  if (channels.length === 0) return null
  return (
    <div>
      <div className="px-2 py-1 text-[10px] uppercase tracking-wider font-semibold text-foreground/40">
        {title}
      </div>
      <div className="space-y-0.5">
        {channels.map((c) => {
          const Icon = KIND_ICON[c.kind] || MessageSquare
          const active = c.id === currentChannelId
          const unread = unreadByChannel?.[c.id] ?? 0
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectChannel(c.id)}
              className={[
                'w-full flex items-center gap-2 px-2 h-8 rounded-md text-[12.5px]',
                active ? 'bg-foreground/[0.08] text-foreground' : 'text-foreground/70 hover:text-foreground hover:bg-foreground/[0.05]',
              ].join(' ')}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate flex-1 text-left">{c.name}</span>
              {unread > 0 && (
                <span className="text-[10.5px] tabular-nums rounded-full px-1.5 py-0.5 bg-foreground/[0.1] text-foreground/80">
                  {unread}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
