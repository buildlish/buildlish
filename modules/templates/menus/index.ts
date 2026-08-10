import type { MenuDefinition } from '@buildlish/core'

/**
 * Templates menu — surfaces the marketplace + install history.
 *
 * The marketplace is a custom React view (`templates_marketplace`)
 * because it needs install-progress streaming + per-template
 * detail panes that don't fit a generic CRUD list. The history
 * views below it are plain list views over instances + runs.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Templates',
    code: 'templates_root',
    icon: 'layout-template',
    sequence: 8,
    children: [
      {
        name: 'Marketplace',
        code: 'templates_marketplace',
        icon: 'sparkles',
        sequence: 0,
        metadata: { component: 'templates_marketplace', fullPage: true },
      },
      { name: 'All templates', code: 'templates_all',       model: 'business_templates', view_type: 'list', icon: 'list',         sequence: 10 },
      { name: 'Installs',      code: 'templates_instances', model: 'template_instances', view_type: 'list', icon: 'check-circle', sequence: 20 },
      { name: 'Run history',   code: 'templates_runs',      model: 'template_runs',      view_type: 'list', icon: 'history',      sequence: 30 },
    ],
  },
]

export default menus
