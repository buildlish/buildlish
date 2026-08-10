import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Forum',
    code: 'forum_main', icon: 'messages-square', sequence: 10,
    children: [
      { name: 'Posts',        code: 'fo_posts',  model: 'ForumPost',     view_type: 'list',   icon: 'list',         sequence: 10 },
      { name: 'Pipeline',     code: 'fo_kanban', model: 'ForumPost',     view_id: 'forumpost.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Unanswered',   code: 'fo_unans',  model: 'ForumPost',     view_type: 'list',   icon: 'help-circle',  sequence: 14 },
      { name: 'Trending',     code: 'fo_trend',  model: 'ForumPost',     view_type: 'list',   icon: 'trending-up',  sequence: 16 },
      { name: 'Comments',     code: 'fo_cmts',   model: 'ForumComment',  view_type: 'list',   icon: 'message-square',sequence: 20 },
      { name: 'Members',      code: 'fo_mems',   model: 'ForumMemberProfile', view_type: 'list', icon: 'users',     sequence: 30 },
    ],
  },
  {
    name: 'Moderation',
    code: 'forum_mod', icon: 'shield', sequence: 20,
    children: [
      { name: 'Action log',   code: 'fo_mod',    model: 'ForumModerationAction', view_type: 'list', icon: 'list-checks',sequence: 10 },
      { name: 'Flagged',      code: 'fo_flag',   model: 'ForumModerationAction', view_type: 'list', icon: 'flag',       sequence: 20 },
      { name: 'Votes',        code: 'fo_votes',  model: 'ForumVote',             view_type: 'list', icon: 'thumbs-up',  sequence: 30 },
    ],
  },
  {
    name: 'Setup',
    code: 'forum_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Communities', code: 'fo_comm', model: 'ForumCommunity', view_type: 'list', icon: 'globe',        sequence: 10 },
      { name: 'Categories',  code: 'fo_cats', model: 'ForumCategory',  view_type: 'list', icon: 'folder-tree',  sequence: 20 },
      { name: 'Badges',      code: 'fo_bdg',  model: 'ForumBadge',     view_type: 'list', icon: 'award',        sequence: 30 },
    ],
  },
]
