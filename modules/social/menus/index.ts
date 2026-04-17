import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Social',
    code: 'social',
    icon: 'share-2',
    sequence: 41,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Content Calendar', code: 'social_content_calendar', model: 'SocialPost', view_id: 'social_post.calendar', view_type: 'calendar', icon: 'calendar', sequence: 1 },
      { name: 'Posts', code: 'social_posts', model: 'SocialPost', view_id: 'social_post.list', view_type: 'list', icon: 'edit-3', sequence: 2 },
      { name: 'Social Inbox', code: 'social_inbox', model: 'SocialComment', view_id: 'social_comment.kanban', view_type: 'kanban', icon: 'inbox', sequence: 3 },
      { name: 'Ad Campaigns', code: 'social_ad_campaigns', model: 'SocialAdCampaign', view_id: 'social_ad_campaign.list', view_type: 'list', icon: 'dollar-sign', sequence: 4 },
      {
        name: 'Analytics',
        code: 'social_analytics',
        icon: 'trending-up',
        sequence: 5,
        children: [
          { name: 'Hashtags', code: 'social_hashtags', model: 'SocialHashtag', view_id: 'social_hashtag.list', view_type: 'list', icon: 'hash', sequence: 1 },
        ],
      },
      {
        name: 'Configuration',
        code: 'social_configuration',
        icon: 'settings',
        sequence: 6,
        children: [
          { name: 'Accounts', code: 'social_accounts', model: 'SocialAccount', view_id: 'social_account.list', view_type: 'list', icon: 'at-sign', sequence: 1 },
        ],
      },
    ],
  },
]
