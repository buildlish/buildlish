import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'CPQ',
    code: 'cpq_main', icon: 'sliders-horizontal', sequence: 10,
    children: [
      { name: 'Configurators',  code: 'cq_cfgs',  model: 'CpqConfigurator', view_type: 'list',   icon: 'list',     sequence: 10 },
      { name: 'By state',       code: 'cq_kanban',model: 'CpqConfigurator', view_id: 'cpqconfigurator.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Quote lines',    code: 'cq_lines', model: 'CpqQuoteLineFacet', view_type: 'list', icon: 'file-text',sequence: 20 },
      { name: 'Pending approvals', code: 'cq_appr', model: 'CpqQuoteLineFacet', view_type: 'list', icon: 'check-square', sequence: 30 },
    ],
  },
  {
    name: 'Rules',
    code: 'cpq_rules', icon: 'workflow', sequence: 20,
    children: [
      { name: 'Options',        code: 'cq_opts',  model: 'CpqOption',       view_type: 'list', icon: 'list-checks',   sequence: 10 },
      { name: 'Option rules',   code: 'cq_orules',model: 'CpqOptionRule',   view_type: 'list', icon: 'git-branch',    sequence: 20 },
      { name: 'Bundle rules',   code: 'cq_brules',model: 'CpqBundleRule',   view_type: 'list', icon: 'package-plus',  sequence: 30 },
      { name: 'Approval rules', code: 'cq_arules',model: 'CpqApprovalRule', view_type: 'list', icon: 'shield-check',  sequence: 40 },
    ],
  },
  {
    name: 'Pricing',
    code: 'cpq_pricing', icon: 'percent', sequence: 30,
    children: [
      { name: 'Pricing tiers', code: 'cq_tiers', model: 'CpqPricingTier', view_type: 'list', icon: 'layers', sequence: 10 },
    ],
  },
]
