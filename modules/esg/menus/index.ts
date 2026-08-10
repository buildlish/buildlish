import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'ESG',
    code: 'esg',
    icon: 'leaf',
    sequence: 48,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Dashboard', code: 'esg_dashboard', icon: 'layout-dashboard', sequence: 1, metadata: { component: 'esg_dashboard' } },
      { name: 'Data Entries', code: 'esg_entries', model: 'EsgEntry', view_id: 'esg_entry.list', view_type: 'list', icon: 'clipboard-list', sequence: 2 },
      {
        name: 'Environmental',
        code: 'esg_environmental',
        icon: 'globe',
        sequence: 3,
        children: [
          { name: 'Emissions (GHG)', code: 'esg_emissions', model: 'EsgEmission', view_id: 'esg_emission.list', view_type: 'list', icon: 'cloud', sequence: 1 },
        ],
      },
      { name: 'Targets', code: 'esg_targets', model: 'EsgTarget', view_id: 'esg_target.list', view_type: 'list', icon: 'target', sequence: 4 },
      { name: 'Initiatives', code: 'esg_initiatives', model: 'EsgInitiative', view_id: 'esg_initiative.kanban', view_type: 'kanban', icon: 'rocket', sequence: 5 },
      { name: 'Materiality', code: 'esg_materiality', model: 'EsgMaterialityTopic', view_id: 'esg_materiality_topic.list', view_type: 'list', icon: 'grid-2x2', sequence: 6 },
      {
        name: 'Reporting',
        code: 'esg_reporting',
        icon: 'file-text',
        sequence: 7,
        children: [
          { name: 'Reports', code: 'esg_reports', model: 'EsgReport', view_id: 'esg_report.list', view_type: 'list', icon: 'file-text', sequence: 1 },
        ],
      },
      {
        name: 'Configuration',
        code: 'esg_config',
        icon: 'settings',
        sequence: 8,
        children: [
          { name: 'Indicators', code: 'esg_indicators', model: 'EsgIndicator', view_id: 'esg_indicator.list', view_type: 'list', icon: 'ruler', sequence: 1 },
          { name: 'Frameworks', code: 'esg_frameworks', model: 'EsgFramework', view_id: 'esg_framework.list', view_type: 'list', icon: 'book-open', sequence: 2 },
        ],
      },
    ],
  },
]
