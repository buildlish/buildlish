import type { MenuDefinition } from '@buildlish/core'

/**
 * Admin-side menus for the operators of the portal — invite people,
 * watch engagement, triage feedback. The portal users themselves see
 * the React shell instead of these menus.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Client Portal',
    code: 'portal_main',
    icon: 'panel-left',
    sequence: 38,
    children: [
      { name: 'Portal users', code: 'portal_users',    model: 'ProjectClientUser',        view_type: 'list', icon: 'user-check',    sequence: 10 },
      { name: 'Invites',      code: 'portal_invites',  model: 'ProjectPortalAccessToken', view_type: 'list', icon: 'mail',          sequence: 20 },
      { name: 'Engagement',   code: 'portal_visits',   model: 'ProjectPortalVisit',       view_type: 'list', icon: 'activity',      sequence: 30 },
      { name: 'Feedback',     code: 'portal_feedback', model: 'ProjectPortalFeedback',    view_type: 'list', icon: 'message-square',sequence: 40 },
    ],
  },
]
