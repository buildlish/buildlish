import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Marketing',
    code: 'marketing',
    icon: 'megaphone',
    sequence: 40,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Campaigns', code: 'marketing_campaigns', model: 'MarketingCampaign', view_id: 'marketing_campaign.list', view_type: 'list', icon: 'send', sequence: 1 },
      { name: 'Templates', code: 'marketing_templates', model: 'MarketingTemplate', view_id: 'marketing_template.list', view_type: 'list', icon: 'file-text', sequence: 2 },
      { name: 'Audiences', code: 'marketing_audiences', model: 'MarketingAudience', view_id: 'marketing_audience.list', view_type: 'list', icon: 'users', sequence: 3 },
      {
        name: 'Automation',
        code: 'marketing_automation',
        icon: 'zap',
        sequence: 4,
        children: [
          { name: 'Automations', code: 'marketing_automations', model: 'MarketingAutomation', view_id: 'marketing_automation.list', view_type: 'list', icon: 'git-branch', sequence: 1 },
          { name: 'Enrollments', code: 'marketing_enrollments', model: 'MarketingAutomationEnrollment', view_id: 'marketing_automation_enrollment.list', view_type: 'list', icon: 'user-check', sequence: 2 },
        ],
      },
      {
        name: 'Analytics',
        code: 'marketing_analytics',
        icon: 'bar-chart-2',
        sequence: 5,
        children: [
          { name: 'Events', code: 'marketing_events', model: 'MarketingEvent', view_id: 'marketing_event.list', view_type: 'list', icon: 'mouse-pointer', sequence: 1 },
          { name: 'Links', code: 'marketing_links', model: 'MarketingLink', view_id: 'marketing_link.list', view_type: 'list', icon: 'link', sequence: 2 },
        ],
      },
      {
        name: 'Configuration',
        code: 'marketing_configuration',
        icon: 'settings',
        sequence: 6,
        children: [
          { name: 'Unsubscribes', code: 'marketing_unsubscribes', model: 'MarketingUnsubscribe', view_id: 'marketing_unsubscribe.list', view_type: 'list', icon: 'user-x', sequence: 1 },
        ],
      },
    ],
  },
]
