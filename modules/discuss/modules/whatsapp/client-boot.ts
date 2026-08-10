/**
 * Client-side boot for the WhatsApp submodule.
 *
 * Auto-discovered by the host shell's bootstrap (Vite glob over
 * `modules/<m>/client-boot.ts`). Calling
 * `registerWhatsAppExtension()` here is what wires the
 * <WindowBadge/> + <TemplatePicker/> into every WhatsApp
 * conversation in the inbox via `ChannelExtensionRegistry`.
 *
 * Idempotent: ChannelExtensionRegistry.register just overwrites,
 * so a hot reload re-running this is safe.
 *
 * NOTE: the glob pattern is `modules/<m>/client-boot.ts` (single-
 * directory depth). This submodule lives at
 * `modules/discuss/modules/whatsapp/`, so its client-boot would
 * NOT be picked up by the parent glob — by design. Parent
 * (discuss) re-exports the registration call from its own
 * client-boot so the submodule still gets wired on shell boot.
 */
import { registerWhatsAppExtension } from './client'

export default function bootWhatsAppClient(): void {
  registerWhatsAppExtension()
}
