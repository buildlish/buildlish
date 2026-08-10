import type React from 'react'

/**
 * ChannelExtensionRegistry — client-side registry of per-kind UI
 * extensions. Inspired by Respond.io's plugin-style channel
 * surface: every channel kind self-registers what it contributes
 * to the inbox (badges, composer overlays, rail decorations).
 *
 * This is the CLIENT counterpart to the server `AdapterRegistry`.
 * The pattern:
 *
 *   • Server side  — AdapterRegistry.register(adapter)
 *     so inbound webhooks know how to parse and outbound knows
 *     how to send.
 *
 *   • Client side  — ChannelExtensionRegistry.register({
 *       kind: 'whatsapp',
 *       Header({conversation, channel}) { return <WindowBadge … /> },
 *       Composer({…}) { return <TemplatePicker … /> },
 *       Rail({channel}) { return <QualityDot … /> },
 *     })
 *     so the inbox renders kind-aware UI without taking a hard dep
 *     on each submodule.
 *
 * New channel kinds (Instagram broadcast, Telegram bot commands,
 * email signature picker) plug in by calling
 * ChannelExtensionRegistry.register once at app boot, then
 * showing up everywhere automatically.
 */

export interface ChannelExtensionContext {
  conversation: any
  channel: any
  /** Submit a message with custom metadata. Used by composer
   *  pickers to flag "this is a template send" etc. */
  send: (body: string, opts?: { metadata?: Record<string, unknown> }) => Promise<void>
}

export interface ChannelExtension {
  /** The Channel.kind this extension is for. */
  kind: string

  /** Optional header pill — shown next to stage/priority. Used by
   *  WhatsApp's WindowBadge ("Window closes in 4h"). */
  Header?: React.ComponentType<ChannelExtensionContext>

  /** Optional overlay mounted above the composer — used by
   *  WhatsApp's TemplatePicker when the user clicks the badge,
   *  by Instagram's broadcast-eligibility hint, etc. The overlay
   *  controls its own open/close state. */
  Composer?: React.ComponentType<ChannelExtensionContext>

  /** Optional rail decoration — small icon next to the channel
   *  name showing health (quality rating, oauth needs-reauth). */
  Rail?: React.ComponentType<{ channel: any }>

  /** Optional setup-wizard step. When the kind needs a custom
   *  config form beyond the adapter's setupSchema(), expose it
   *  here and the AddChannelWizard mounts it. */
  Setup?: React.ComponentType<{
    config: Record<string, unknown>
    onConfigChange: (patch: Record<string, unknown>) => void
  }>
}

class Registry {
  private byKind = new Map<string, ChannelExtension>()

  register(ext: ChannelExtension): void {
    if (this.byKind.has(ext.kind)) {
      // eslint-disable-next-line no-console
      console.warn(`[ChannelExtensionRegistry] overwriting extension for kind "${ext.kind}"`)
    }
    this.byKind.set(ext.kind, ext)
  }

  get(kind: string): ChannelExtension | null {
    return this.byKind.get(kind) ?? null
  }

  all(): ChannelExtension[] {
    return Array.from(this.byKind.values())
  }
}

export const ChannelExtensionRegistry = new Registry()
