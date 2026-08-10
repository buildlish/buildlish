'use client'

import React from 'react'
import { ChannelExtensionRegistry } from './ChannelExtensionRegistry'

/**
 * useChannelExtras — assembles the JSX bits the kind-specific
 * extension contributes for the focused conversation.
 *
 * Returns an object the ConversationThread spreads into its
 * `channelExtras` prop. No-ops when no extension is registered
 * for the channel's kind, so the inbox stays clean for plain
 * channels (email, sms, internal).
 *
 * Decoupling rationale: this hook is the ONLY place that knows
 * about ChannelExtensionRegistry. Submodules (WhatsApp,
 * Instagram, etc.) register at boot; this hook reads. The
 * thread stays unaware of any specific kind.
 */
export function useChannelExtras(
  conversation: any | null,
  channel: any | null,
  send: (body: string, opts?: { metadata?: Record<string, unknown> }) => Promise<void>,
): {
  headerBadges?: React.ReactNode
  composerOverlay?: React.ReactNode
  composerExtras?: React.ReactNode
} | undefined {
  return React.useMemo(() => {
    if (!conversation || !channel) return undefined
    const ext = ChannelExtensionRegistry.get(channel.kind)
    if (!ext) return undefined
    const ctx = { conversation, channel, send }
    return {
      headerBadges: ext.Header ? <ext.Header {...ctx} /> : undefined,
      composerOverlay: ext.Composer ? <ext.Composer {...ctx} /> : undefined,
      composerExtras: undefined,
    }
    // The send fn is stable across renders in the inbox's
    // useCallback wrapper — we don't need to add it to the
    // dependency array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation?.id, channel?.id, channel?.kind])
}
