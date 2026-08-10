/**
 * Client-side boot for the Discuss module.
 *
 * Auto-discovered by the host shell's bootstrap (`modules/*\/client-boot.ts`).
 *
 * Responsibilities:
 *   1. Call WhatsApp submodule's bootstrap so its inbox extensions
 *      register. The parent does this because the bootstrap glob
 *      only walks one level deep — submodules don't get picked up
 *      directly.
 *
 * Other future Discuss-level wiring (Slack inbox extension,
 * Telegram quick-reply picker, etc.) lands here following the
 * same pattern.
 */
import bootWhatsAppClient from './modules/whatsapp/client-boot'

export default function bootDiscussClient(): void {
  try {
    bootWhatsAppClient()
  } catch (e) {
    // Submodule may not be installed; that's fine — degrade silently.
    // eslint-disable-next-line no-console
    console.warn('[discuss client-boot] WhatsApp extension failed to register:', e)
  }
}
