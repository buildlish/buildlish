/**
 * Yahya channels for onboarding. The `app` channel routes every
 * inbound chat message from the in-app onboarding component to the
 * BusinessConsultant agent. The `whatsapp` channel is provisioned
 * empty — operators fill in the secret/externalRef from settings to
 * also accept consultant conversations over WhatsApp.
 *
 * Same agent on both surfaces; the user can start the conversation
 * in-app and continue from their phone without losing context.
 */
export default {
  model: 'yahya_channels',
  noupdate: true,
  records: [
    {
      xmlid: 'yahya_channel_onboarding_app',
      code: 'onboarding_app',
      name: 'Onboarding (in-app)',
      platform: 'webhook',
      defaultAgentCode: 'onboarding.business_consultant',
      isActive: true,
      readOnly: false,
    },
    {
      xmlid: 'yahya_channel_onboarding_whatsapp',
      code: 'onboarding_whatsapp',
      name: 'Onboarding (WhatsApp)',
      platform: 'whatsapp',
      defaultAgentCode: 'onboarding.business_consultant',
      isActive: false, // operator activates after wiring WhatsApp credentials
      readOnly: false,
    },
  ],
}
