import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'HR Cases',
    code: 'hrc_main',
    icon: 'life-buoy',
    sequence: 10,
    children: [
      { name: 'My cases',      code: 'hrc_mine',   model: 'HrCase', view_type: 'kanban', icon: 'user',            sequence: 10 },
      { name: 'Assigned to me',code: 'hrc_ass',    model: 'HrCase', view_type: 'list',   icon: 'inbox',           sequence: 20 },
      { name: 'All cases',     code: 'hrc_all',    model: 'HrCase', view_type: 'list',   icon: 'list',            sequence: 30 },
      { name: 'SLA risk',      code: 'hrc_sla',    model: 'HrCase', view_type: 'list',   icon: 'alert-triangle',  sequence: 40 },
      { name: 'Confidential',  code: 'hrc_conf',   model: 'HrCase', view_type: 'list',   icon: 'shield',          sequence: 50 },
      { name: 'Messages',      code: 'hrc_msg',    model: 'HrCaseMessage', view_type: 'list', icon: 'message-square', sequence: 60 },
    ],
  },
  {
    name: 'Knowledge Base',
    code: 'hrc_kb',
    icon: 'book-open',
    sequence: 20,
    children: [
      { name: 'Articles',       code: 'hrc_kb_all',   model: 'HrKnowledgeArticle', view_type: 'kanban', icon: 'file-text', sequence: 10 },
      { name: 'Drafts',         code: 'hrc_kb_draft', model: 'HrKnowledgeArticle', view_type: 'list',   icon: 'edit',      sequence: 20 },
      { name: 'Due for review', code: 'hrc_kb_rev',   model: 'HrKnowledgeArticle', view_type: 'list',   icon: 'calendar-check', sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrc_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Case types', code: 'hrc_types',   model: 'HrCaseType',   view_type: 'list', icon: 'tag',           sequence: 10 },
      { name: 'Policies',   code: 'hrc_pol',     model: 'HrCasePolicy', view_type: 'list', icon: 'shield-check',  sequence: 20 },
    ],
  },
]
