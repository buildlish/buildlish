/**
 * Default portal settings. Tenants override.
 *
 * Targets the canonical `settings` model (modules/base/models/Setting.model.ts).
 * Was previously pointed at the non-existent `system_settings` table —
 * boot logged "Model 'system_settings' not found" and silently skipped
 * every row, leaving new tenants with no portal defaults.
 */
export default {
  model: 'settings',
  noupdate: false,
  records: [
    {
      xmlid: 'project_portal.settings_default',
      // Setting schema requires { scope, module, category, key, value, type }.
      scope: 'system',
      module: 'project_portal',
      category: 'defaults',
      key: 'project_portal.defaults',
      type: 'json',
      label: 'Project portal defaults',
      description: 'Default settings applied across all client portals',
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
      isPublic: false,
    },
  ],
}
