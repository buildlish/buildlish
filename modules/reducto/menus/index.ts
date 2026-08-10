import type { MenuDefinition } from '@buildlish/core'

/**
 * Reducto menus — slot into the documents app's existing `documents_setup`
 * group rather than creating a separate top-level Reducto group. The
 * loader merges menus by `code`; both this file and the documents module
 * declare `code: 'documents_setup'` so the children land side-by-side
 * (DocumentType + Reducto credentials/configs/jobs) under one Setup pane.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'doc.menu.setup',
    code: 'documents_setup',
    icon: 'settings-2',
    sequence: 290,
    children: [
      { name: 'reducto.menu.credentials', code: 'reducto_credentials', model: 'ReductoCredential', view_type: 'list', icon: 'key-square',    sequence: 100 },
      { name: 'reducto.menu.configs',     code: 'reducto_configs',     model: 'ReductoConfig',     view_type: 'list', icon: 'sliders',       sequence: 110 },
      { name: 'reducto.menu.jobs',        code: 'reducto_jobs',        model: 'ReductoParseJob',   view_type: 'list', icon: 'activity',      sequence: 120 },
      { name: 'reducto.menu.jobs_board',  code: 'reducto_jobs_board',  model: 'ReductoParseJob',   view_id: 'reductoparsejob.kanban', view_type: 'kanban', icon: 'kanban-square', sequence: 122 },
    ],
  },
]
