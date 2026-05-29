/**
 * Default portal settings. Tenants override.
 */
export default {
  model: 'system_settings',
  noupdate: false,
  records: [
    {
      xmlid: 'project_portal.settings_default',
      key: 'project_portal.defaults',
      value: {
        defaultInviteTtlDays: 14,
        defaultStatusEmailFrequency: 'weekly',
        allowClientUploads: true,
        allowClientComments: true,
        requireApprovalForClientUploads: true,
        showBudgetByDefault: false,
        showTimesheetsByDefault: false,
        showRisksByDefault: false,
        feedbackEnabled: true,
        portalBrandName: '{{tenant.name}} Portal',
        loginPageTagline: 'Welcome — sign in to see your projects.',
      },
      description: 'Default settings applied across all client portals',
    },
  ],
}
