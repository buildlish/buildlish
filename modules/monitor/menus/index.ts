import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Monitor',
    code: 'monitor',
    icon: 'activity',
    sequence: 42,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Dashboard', code: 'monitor_dashboard', icon: 'layout-dashboard', sequence: 1, metadata: { component: 'monitor_dashboard' } },
      { name: 'Sites', code: 'monitor_sites', model: 'MonitorSite', view_id: 'monitor_site.list', view_type: 'list', icon: 'globe', sequence: 2 },
      { name: 'Incidents', code: 'monitor_incidents', model: 'MonitorIncident', view_id: 'monitor_incident.kanban', view_type: 'kanban', icon: 'alert-triangle', sequence: 3 },
      {
        name: 'SEO',
        code: 'monitor_seo',
        icon: 'search',
        sequence: 4,
        children: [
          { name: 'Pages', code: 'monitor_pages', model: 'MonitorPage', view_id: 'monitor_page.list', view_type: 'list', icon: 'file', sequence: 1 },
          { name: 'Keywords', code: 'monitor_keywords', model: 'MonitorKeyword', view_id: 'monitor_keyword.list', view_type: 'list', icon: 'key', sequence: 2 },
          { name: 'Backlinks', code: 'monitor_backlinks', model: 'MonitorBacklink', view_id: 'monitor_backlink.list', view_type: 'list', icon: 'external-link', sequence: 3 },
          { name: 'Competitors', code: 'monitor_competitors', model: 'MonitorCompetitor', view_id: 'monitor_competitor.list', view_type: 'list', icon: 'users', sequence: 4 },
        ],
      },
      { name: 'UTM Links', code: 'monitor_utm_links', model: 'MonitorUtmLink', view_id: 'monitor_utm_link.list', view_type: 'list', icon: 'link-2', sequence: 5 },
      {
        name: 'Logs',
        code: 'monitor_logs',
        icon: 'list',
        sequence: 6,
        children: [
          { name: 'Checks', code: 'monitor_checks', model: 'MonitorCheck', view_id: 'monitor_check.list', view_type: 'list', icon: 'check-circle', sequence: 1 },
        ],
      },
    ],
  },
]
