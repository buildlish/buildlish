import { WindowTracker } from './WindowTracker'

/**
 * WindowSendGuard — blocks free-text WhatsApp sends outside the
 * 24-hour Customer Service Window.
 *
 * Registered with Discuss's SendGuardRegistry at submodule boot.
 * Discuss core runs it before every WhatsApp send (it never
 * imports this file — the dependency points the right way).
 *
 * Rule (Meta policy): inside the window, free text is fine;
 * outside it, ONLY an approved template may be sent. A message is
 * treated as a template when the composer / agent marked it so via
 * `metadata.template` (the WhatsAppMetaAdapter reads the same flag
 * when building the outbound payload).
 *
 * Denials carry `hint.requireTemplate` so the inbox composer can
 * flip straight to the template picker.
 */
export const WindowSendGuard = {
  code: 'whatsapp_window',
  kinds: ['whatsapp'],

  async check(_channel: any, conversation: any, message: any) {
    // A template send is always allowed — that's the whole point of
    // templates: they reopen / operate outside the window.
    const isTemplate = !!(message?.metadata?.template || message?.metadata?.whatsapp?.template)
    if (isTemplate) return { allow: true }

    const window = await WindowTracker.getWindow(conversation.id).catch(() => null)
    const open = !!window?.isOpen
    if (open) return { allow: true }

    return {
      allow: false,
      reason: window
        ? 'WhatsApp 24h window closed — send an approved template to re-engage.'
        : 'No WhatsApp window — the contact has never messaged this number. Use an approved template.',
      hint: { requireTemplate: true },
    }
  },
}
