import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Inspections',
    code: 'opsqc_main',
    icon: 'clipboard-check',
    sequence: 10,
    children: [
      { name: 'Inspections',      code: 'opsqc_qi',  model: 'QualityInspection',     view_type: 'kanban', icon: 'clipboard-check', sequence: 10 },
      { name: 'Inspection lines', code: 'opsqc_qil', model: 'QualityInspectionLine', view_type: 'list',   icon: 'list-checks',     sequence: 20 },
    ],
  },
  {
    name: 'Non-conformance',
    code: 'opsqc_nc',
    icon: 'alert-circle',
    sequence: 20,
    children: [
      { name: 'NCRs',     code: 'opsqc_ncr',  model: 'NonConformanceReport', view_type: 'kanban', icon: 'alert-circle', sequence: 10 },
      { name: 'CAPA',     code: 'opsqc_capa', model: 'CorrectiveAction',     view_type: 'kanban', icon: 'shield-check', sequence: 20 },
    ],
  },
  {
    name: 'Audits',
    code: 'opsqc_aud_main',
    icon: 'shield',
    sequence: 30,
    children: [
      { name: 'Audits',       code: 'opsqc_aud',  model: 'QualityAudit',      view_type: 'kanban', icon: 'shield',  sequence: 10 },
      { name: 'Certificates', code: 'opsqc_cert', model: 'QualityCertificate',view_type: 'list',   icon: 'award',   sequence: 20 },
    ],
  },
  {
    name: 'Configuration',
    code: 'opsqc_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Quality plans', code: 'opsqc_plans',  model: 'QualityPlan',       view_type: 'list', icon: 'book',         sequence: 10 },
      { name: 'Checkpoints',   code: 'opsqc_cp',     model: 'QualityCheckpoint', view_type: 'list', icon: 'check-circle', sequence: 20 },
    ],
  },
]
