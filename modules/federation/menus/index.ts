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
        name: 'Sagas',
        code: 'federation_sagas_menu',
        icon: 'workflow',
        sequence: 20,
        metadata: { component: 'federation_sagas' },
      },
    ],
  },
]
