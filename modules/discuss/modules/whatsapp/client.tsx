/**
 * Client-side exports for the WhatsApp submodule.
 *
 * The side-effect-free named exports give hosts the raw building
 * blocks. The `registerWhatsAppExtension()` call wires our
 * WindowBadge + TemplatePicker into the Discuss inbox via
 * ChannelExtensionRegistry — call it once at app boot (e.g. in
 * the shell's app-entry) and every WhatsApp conversation in the
 * inbox gets the WhatsApp-aware UI automatically.
 *
 * Splitting register from the named exports lets hosts that want
 * a totally custom inbox skip the auto-wire and still get the
 * components they need.
 */
import React from 'react'
// `@buildlish/module-discuss` is a sibling workspace package, but the
// whatsapp submodule lives one level deeper than the workspace glob
// (`modules/*`), so pnpm doesn't symlink it into our perspective.
// Reach the parent module via a relative path.
import { ChannelExtensionRegistry } from '../../client'
import { TemplatePicker } from './components/TemplatePicker'
import { WindowBadge } from './components/WindowBadge'

export { TemplatePicker, WindowBadge }

/**
 * Register the WhatsApp extension. Idempotent — safe to call
 * from React effects or app-entry shims that may run more than
 * once during hot reload.
 */
export function registerWhatsAppExtension(): void {
  ChannelExtensionRegistry.register({
    kind: 'whatsapp',

    Header({ conversation }) {
      // The badge owns its own polling + state — we just mount it
      // for whatsapp conversations.
      return <WindowBadge conversationId={conversation.id} />
    },

    Composer({ conversation, channel, send }) {
      // Default OFF — the badge's onClick is supposed to be wired
      // by the host, but the picker is also accessible via a
      // small trigger button below.
      const [open, setOpen] = React.useState(false)
      return (
        <div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-[11px] text-foreground/55 hover:text-foreground inline-flex items-center gap-1"
          >
            {open ? 'Close template picker' : 'Use approved template…'}
          </button>
          {open && (
            <div className="mt-2">
              <TemplatePicker
                channelId={channel.id}
                onPick={async ({ templateName, templateLanguage, templateVariables, previewBody }) => {
                  await send(previewBody, {
                    metadata: { templateName, templateLanguage, templateVariables },
                  })
                  setOpen(false)
                }}
                onCancel={() => setOpen(false)}
              />
            </div>
          )}
        </div>
      )
    },
  })
}
