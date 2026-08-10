'use client'

import React from 'react'
import { ChannelRail } from '../components/ChannelRail'
import { ConversationList } from '../components/ConversationList'
import { ConversationThread } from '../components/ConversationThread'
import { useChannelExtras } from '../components/useChannelExtras'

/**
 * InboxView — main shell of the Discuss module.
 *
 * Four columns:
 *   • ChannelRail        — pick a channel (or "all")
 *   • ConversationList   — list of threads in that channel
 *   • ConversationThread — messages + composer for the focused thread
 *   • (optional) sidebar — CRM cross-link, skills used (Phase 5)
 *
 * Polling refresh on a 6s tick when the window has focus; websocket
 * push (gateway side) bumps a counter via the `bus.discuss` channel
 * the host wires — falls back gracefully to polling when ws is
 * absent. Kept dead simple here to avoid taking a ws hard dep in
 * the module.
 */
interface Props {
  currentUserId?: string | null
}

export const InboxView: React.FC<Props> = ({ currentUserId }) => {
  const [channels, setChannels] = React.useState<any[]>([])
  const [currentChannelId, setCurrentChannelId] = React.useState<string | null>(null)
  const [conversations, setConversations] = React.useState<any[]>([])
  const [currentConvId, setCurrentConvId] = React.useState<string | null>(null)
  const [messages, setMessages] = React.useState<any[]>([])
  const [pendingDraft, setPendingDraft] = React.useState<any | null>(null)
  const [query, setQuery] = React.useState('')
  const [stageFilter, setStageFilter] = React.useState('')

  // Initial channel load.
  React.useEffect(() => {
    void fetchChannels().then(setChannels)
  }, [])

  // Conversation list refresh on channel / stage change + polling.
  React.useEffect(() => {
    let cancelled = false
    const refresh = () => {
      void fetchConversations({ channelId: currentChannelId, stage: stageFilter })
        .then((rows) => { if (!cancelled) setConversations(rows) })
    }
    refresh()
    const handle = setInterval(refresh, 6000)
    return () => { cancelled = true; clearInterval(handle) }
  }, [currentChannelId, stageFilter])

  // Messages for the focused conversation.
  React.useEffect(() => {
    if (!currentConvId) { setMessages([]); setPendingDraft(null); return }
    let cancelled = false
    const refresh = () => {
      void fetchMessages(currentConvId).then((rows) => {
        if (cancelled) return
        setMessages(rows)
        const pending = rows.find((m) => m.status === 'pending_approval' && m.direction === 'out')
        setPendingDraft(pending ?? null)
      })
    }
    refresh()
    const handle = setInterval(refresh, 4000)
    return () => { cancelled = true; clearInterval(handle) }
  }, [currentConvId])

  const currentConversation = conversations.find((c) => c.id === currentConvId) ?? null
  const currentChannel = currentConversation
    ? channels.find((c) => c.id === currentConversation.channelId) ?? null
    : null
  const unreadByChannel = React.useMemo(() => {
    const m: Record<string, number> = {}
    for (const c of conversations) {
      if ((c.unreadCount ?? 0) > 0) m[c.channelId] = (m[c.channelId] ?? 0) + c.unreadCount
    }
    return m
  }, [conversations])

  const handleSend = async (body: string, opts?: { metadata?: Record<string, unknown> }) => {
    if (!currentConvId) return
    await sendMessage(currentConvId, {
      body,
      send: true,
      skipApproval: true,
      metadata: opts?.metadata,
    })
  }
  const handleApproveDraft = async () => {
    if (!pendingDraft) return
    await approveDraft(pendingDraft.id)
  }
  const handleEditDraft = async (body: string) => {
    if (!pendingDraft) return
    await editAndSend(pendingDraft.id, body)
  }
  const handleAssign = async (userId: string | null) => {
    if (!currentConvId) return
    await patchConversation(currentConvId, { assignedUserId: userId })
  }
  const handleStage = async (stage: string) => {
    if (!currentConvId) return
    await patchConversation(currentConvId, { stage })
  }
  const handleRetry = async (messageId: string) => {
    await retryMessage(messageId)
  }

  return (
    <div className="flex h-full min-h-0 bg-background">
      <ChannelRail
        channels={channels}
        currentChannelId={currentChannelId}
        unreadByChannel={unreadByChannel}
        onSelectChannel={(id) => { setCurrentChannelId(id); setCurrentConvId(null) }}
        onAddChannel={() => setWizardOpen(true)}
      />
      <ConversationList
        conversations={conversations}
        currentUserId={currentUserId}
        currentConversationId={currentConvId}
        query={query}
        stageFilter={stageFilter}
        onQueryChange={setQuery}
        onStageFilterChange={setStageFilter}
        onSelectConversation={setCurrentConvId}
      />
      <ConversationThread
        conversation={currentConversation}
        // Compose kind-specific extras here so the thread itself
        // stays kind-agnostic. New channel kinds plug in by
        // extending this resolver, not by editing the thread.
        channelExtras={useChannelExtras(currentConversation, currentChannel, handleSend)}
        messages={messages.filter((m) => m.status !== 'pending_approval')}
        pendingDraft={pendingDraft}
        onSend={handleSend}
        onApproveDraft={handleApproveDraft}
        onEditDraft={handleEditDraft}
        onAssign={handleAssign}
        onChangeStage={handleStage}
        onRetry={handleRetry}
      />

      <AddChannelWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onChannelCreated={(c) => {
          // Refresh the channel list + jump straight into the new one
          void fetchChannels().then(setChannels)
          setCurrentChannelId(c.id)
        }}
      />
    </div>
  )
}

// ── data ──────────────────────────────────────────────────────────

async function fetchChannels(): Promise<any[]> {
  try {
    const res = await fetch('/api/discuss/channels', { headers: authHeaders() })
    return res.ok ? await res.json() : []
  } catch { return [] }
}
async function fetchConversations(filter: { channelId: string | null; stage: string }): Promise<any[]> {
  try {
    const params = new URLSearchParams()
    if (filter.channelId) params.set('channelId', filter.channelId)
    if (filter.stage) params.set('stage', filter.stage)
    params.set('limit', '100')
    const res = await fetch(`/api/discuss/conversations?${params.toString()}`, { headers: authHeaders() })
    return res.ok ? await res.json() : []
  } catch { return [] }
}
async function fetchMessages(convId: string): Promise<any[]> {
  try {
    const res = await fetch(`/api/discuss/conversations/${convId}/messages`, { headers: authHeaders() })
    return res.ok ? await res.json() : []
  } catch { return [] }
}
async function sendMessage(convId: string, body: any): Promise<void> {
  try {
    await fetch(`/api/discuss/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(body),
    })
  } catch { /* ignore */ }
}
async function approveDraft(messageId: string): Promise<void> {
  try {
    await fetch(`/api/discuss/messages/${messageId}/send`, { method: 'POST', headers: authHeaders() })
  } catch { /* ignore */ }
}
async function editAndSend(messageId: string, body: string): Promise<void> {
  try {
    // PATCH the body then send. The route would normally combine these.
    await fetch(`/api/v1/discuss_messages/${messageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ body }),
    })
    await approveDraft(messageId)
  } catch { /* ignore */ }
}
async function patchConversation(convId: string, patch: any): Promise<void> {
  try {
    await fetch(`/api/discuss/conversations/${convId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(patch),
    })
  } catch { /* ignore */ }
}
async function retryMessage(messageId: string): Promise<void> {
  try {
    await fetch(`/api/discuss/messages/${messageId}/retry`, { method: 'POST', headers: authHeaders() })
  } catch { /* ignore */ }
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
