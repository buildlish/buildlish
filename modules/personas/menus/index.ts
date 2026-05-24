import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Audiences',
    code: 'personas_menu_group',
    icon: 'user-cog',
    sequence: 97,
    children: [
      { name: 'Personas',        code: 'personas_list',        model: 'Persona',       view_type: 'list', icon: 'users-round',   sequence: 10 },
      { name: 'Persona domains', code: 'persona_domains_list', model: 'PersonaDomain', view_type: 'list', icon: 'globe',          sequence: 20 },
    ],
  },
]
