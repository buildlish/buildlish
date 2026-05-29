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
      {
        name: 'Audience',
        code: 'marketing_audience_group',
        icon: 'users',
        sequence: 3,
        children: [
          { name: 'Lists', code: 'marketing_lists', model: 'MarketingList', view_id: 'marketing_list.list', view_type: 'list', icon: 'list', sequence: 1 },
          { name: 'Contacts', code: 'marketing_contacts', model: 'MarketingContact', view_id: 'marketing_contact.list', view_type: 'list', icon: 'user', sequence: 2 },
          { name: 'Subscriptions', code: 'marketing_list_contacts', model: 'MarketingListContact', view_id: 'marketing_list_contact.list', view_type: 'list', icon: 'user-plus', sequence: 3 },
          { name: 'Segments', code: 'marketing_segments', model: 'MarketingSegment', view_id: 'marketing_segment.list', view_type: 'list', icon: 'filter', sequence: 4 },
          { name: 'Audiences (legacy)', code: 'marketing_audiences', model: 'MarketingAudience', view_id: 'marketing_audience.list', view_type: 'list', icon: 'users', sequence: 5 },
        ],
      },
      {
        name: 'Signup Forms',
        code: 'marketing_forms_group',
        icon: 'edit-3',
        sequence: 4,
        children: [
          { name: 'Forms', code: 'marketing_forms', model: 'MarketingForm', view_id: 'marketing_form.list', view_type: 'list', icon: 'edit-3', sequence: 1 },
          { name: 'Submissions', code: 'marketing_form_submissions', model: 'MarketingFormSubmission', view_id: 'marketing_form_submission.list', view_type: 'list', icon: 'inbox', sequence: 2 },
        ],
      },
      {
        name: 'Automation',
        code: 'marketing_automation',
        icon: 'zap',
        sequence: 5,
        children: [
          { name: 'Automations', code: 'marketing_automations', model: 'MarketingAutomation', view_id: 'marketing_automation.list', view_type: 'list', icon: 'git-branch', sequence: 1 },
          { name: 'Enrollments', code: 'marketing_enrollments', model: 'MarketingAutomationEnrollment', view_id: 'marketing_automation_enrollment.list', view_type: 'list', icon: 'user-check', sequence: 2 },
        ],
      },
      {
        name: 'Analytics',
        code: 'marketing_analytics',
        icon: 'bar-chart-2',
        sequence: 6,
        children: [
          { name: 'Events', code: 'marketing_events', model: 'MarketingEvent', view_id: 'marketing_event.list', view_type: 'list', icon: 'mouse-pointer', sequence: 1 },
          { name: 'Links', code: 'marketing_links', model: 'MarketingLink', view_id: 'marketing_link.list', view_type: 'list', icon: 'link', sequence: 2 },
          { name: 'Bounces', code: 'marketing_bounces', model: 'MarketingBounce', view_id: 'marketing_bounce.list', view_type: 'list', icon: 'alert-triangle', sequence: 3 },
        ],
      },
      {
        name: 'Compliance',
        code: 'marketing_compliance',
        icon: 'shield',
        sequence: 7,
        children: [
          { name: 'Blacklist', code: 'marketing_blacklist', model: 'MarketingBlacklist', view_id: 'marketing_blacklist.list', view_type: 'list', icon: 'slash', sequence: 1 },
          { name: 'Consent Log', code: 'marketing_consent_logs', model: 'MarketingConsentLog', view_id: 'marketing_consent_log.list', view_type: 'list', icon: 'check-square', sequence: 2 },
          { name: 'Unsubscribes', code: 'marketing_unsubscribes', model: 'MarketingUnsubscribe', view_id: 'marketing_unsubscribe.list', view_type: 'list', icon: 'user-x', sequence: 3 },
        ],
      },
      {
        name: 'Configuration',
        code: 'marketing_configuration',
        icon: 'settings',
        sequence: 8,
        children: [
          { name: 'Mail Servers', code: 'marketing_mail_servers', model: 'MarketingMailServer', view_id: 'marketing_mail_server.list', view_type: 'list', icon: 'server', sequence: 1 },
        ],
      },
    ],
  },
]
