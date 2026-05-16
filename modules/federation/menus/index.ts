import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Federation',
    code: 'federation_menu_group',
    icon: 'network',
    sequence: 96,
    children: [
      {
        name: 'Services',
        code: 'federation_services_menu',
        icon: 'boxes',
        sequence: 10,
        metadata: { component: 'federation_services' },
      },
      {
        name: 'Saga Editor',
        code: 'federation_saga_editor_menu',
        icon: 'workflow',
        sequence: 20,
        metadata: { component: 'federation_saga_editor' },
      },
      {
        name: 'Executions',
        code: 'federation_sagas_menu',
        icon: 'history',
        sequence: 30,
        metadata: { component: 'federation_sagas' },
      },
      {
        name: 'Saga Templates',
        code: 'federation_saga_templates_menu',
        model: 'SagaTemplate',
        view_type: 'list',
        icon: 'file-code',
        sequence: 40,
      },
    ],
  },
]
