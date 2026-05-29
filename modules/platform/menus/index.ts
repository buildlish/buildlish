import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Platform',
    code: 'platform_menu_root',
    icon: 'layers',
    sequence: 5,
    children: [
      { name: 'Workspaces',    code: 'platform_workspaces',     model: 'Workspace',       view_type: 'list', icon: 'building-2',   sequence: 10 },
      { name: 'Members',       code: 'platform_members',        model: 'WorkspaceMember', view_type: 'list', icon: 'users',        sequence: 15 },
      { name: 'Invitations',   code: 'platform_invitations',    model: 'Invitation',      view_type: 'list', icon: 'mail-plus',    sequence: 20 },
      { name: 'Environments',  code: 'platform_environments',   model: 'Environment',     view_type: 'list', icon: 'server',       sequence: 30 },
      { name: 'Deployments',   code: 'platform_deployments',    model: 'Deployment',      view_type: 'list', icon: 'rocket',       sequence: 35 },
      { name: 'Module installs',code: 'platform_module_installs',model: 'ModuleInstall',  view_type: 'list', icon: 'puzzle',       sequence: 40 },
      { name: 'Domains',       code: 'platform_domains',        model: 'Domain',          view_type: 'list', icon: 'globe',        sequence: 50 },
      { name: 'API keys',      code: 'platform_api_keys',       model: 'ApiKey',          view_type: 'list', icon: 'key-round',    sequence: 55 },
      { name: 'Billing',       code: 'platform_billing',        model: 'BillingAccount',  view_type: 'list', icon: 'credit-card',  sequence: 70 },
      { name: 'Subscriptions', code: 'platform_subscriptions',  model: 'Subscription',    view_type: 'list', icon: 'badge-dollar-sign', sequence: 75 },
      { name: 'Usage',         code: 'platform_usage',          model: 'UsageRecord',     view_type: 'list', icon: 'gauge',        sequence: 80 },
      { name: 'Activity',      code: 'platform_activity',       model: 'AuditEvent',      view_type: 'list', icon: 'history',      sequence: 90 },
    ],
  },
]
