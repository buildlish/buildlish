export const menus = [
  {
    name: 'Notifications',
    code: 'notify_group',
    icon: 'bell',
    sequence: 10,
    children: [
      {
        name: 'Templates',
        code: 'notify_templates_menu',
        model: 'NotifyTemplate',
        view_type: 'list',
        icon: 'file-text',
        sequence: 10,
      },
      {
        name: 'Delivery Log',
        code: 'notify_logs_menu',
        model: 'NotifyLog',
        view_type: 'list',
        icon: 'scroll-text',
        sequence: 20,
      },
      {
        name: 'Preferences',
        code: 'notify_preferences_menu',
        model: 'NotifyPreference',
        view_type: 'list',
        icon: 'settings',
        sequence: 30,
      },
    ],
  },
]
