import type { MenuDefinition } from '@buildlish/core'

/**
 * UI Kit Playground — four leaves under one group, each pointing at a
 * real workspace table so the new view types get exercised against
 * production-shaped data. `menus` (self-referential parent_id, lots of
 * rows) is the natural test bed for spreadsheet + mindmap.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'UI Playground',
    code: 'uikit_root',
    icon: 'flask-conical',
    sequence: 999,
    children: [
      {
        name: 'Modal view — new user',
        code: 'uikit_modal_demo',
        model: 'users',
        view_type: 'modal',
        view_id: 'uikit.users.modal',
        icon: 'square',
        sequence: 10,
      },
      {
        name: 'Spreadsheet — menus',
        code: 'uikit_spreadsheet_demo',
        model: 'menus',
        view_type: 'spreadsheet',
        view_id: 'uikit.menus.spreadsheet',
        icon: 'grid-3x3',
        sequence: 20,
      },
      {
        name: 'Mindmap — menu tree',
        code: 'uikit_mindmap_demo',
        model: 'menus',
        view_type: 'mindmap',
        view_id: 'uikit.menus.mindmap',
        icon: 'network',
        sequence: 30,
      },
      {
        name: 'Whiteboard — freeform',
        code: 'uikit_whiteboard_demo',
        model: 'menus',
        view_type: 'whiteboard',
        view_id: 'uikit.whiteboard',
        icon: 'palette',
        sequence: 40,
      },
    ],
  },
]

export default menus
