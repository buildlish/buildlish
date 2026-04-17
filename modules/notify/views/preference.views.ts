export const preferenceViews = [
  {
    id: 'notify_preference.list',
    name: 'Notification Preferences',
    model: 'NotifyPreference',
    type: 'list',
    module: 'notify',
    is_default: true,
    definition: {
      id: 'notify_preference.list',
      name: 'Notification Preferences',
      type: 'list',
      model: 'NotifyPreference',
      search: true,
      create: true,
      edit: true,
      delete: true,
      fields: {
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        category: { type: 'string', string: 'Category' },
        channelInApp: { type: 'boolean', string: 'In-App' },
        channelEmail: { type: 'boolean', string: 'Email' },
        channelSms: { type: 'boolean', string: 'SMS' },
        channelPush: { type: 'boolean', string: 'Push' },
      },
    },
  },
  {
    id: 'notify_preference.form',
    name: 'Preference',
    model: 'NotifyPreference',
    type: 'form',
    module: 'notify',
    is_default: true,
    definition: {
      id: 'notify_preference.form',
      name: 'Preference',
      type: 'form',
      model: 'NotifyPreference',
      edit: true,
      fields: {
        userId: { type: 'many2one', string: 'User', relation: 'users', required: true },
        category: { type: 'string', string: 'Category', required: true },
        channelInApp: { type: 'boolean', string: 'In-App Notifications' },
        channelEmail: { type: 'boolean', string: 'Email Notifications' },
        channelSms: { type: 'boolean', string: 'SMS Notifications' },
        channelPush: { type: 'boolean', string: 'Push Notifications' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['userId', 'category'] },
        ],
        tabs: [
          {
            name: 'Channels',
            groups: [
              { columns: 2, fields: ['channelInApp', 'channelEmail', 'channelSms', 'channelPush'] },
            ],
          },
        ],
      },
    },
  },
]
