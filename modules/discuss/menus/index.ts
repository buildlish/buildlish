import type { MenuDefinition } from '@buildlish/core'

/**
 * Discuss menu — the single canonical tree for the Discuss app.
 *
 * Submodule inheritance pattern: the parent module's menu file is
 * the ONLY menu file. Submodules (WhatsApp, Telegram, etc.) ship
 * their models + routes + skills but DO NOT ship their own menu
 * tree — their items appear here, inside the right Discuss group.
 *
 * Why this pattern: the ModuleLoader prunes children of a top-
 * level group that aren't in the current definition (see
 * ModuleLoader.seedMenusFromDefinitions). If WhatsApp shipped its
 * own menu redeclaring the "Configuration" group, it would DELETE
 * any Discuss config children not in the WhatsApp definition.
 * Single-source ownership avoids that footgun and gives users one
 * place to look for any feature.
 *
 * Custom view convention: entries with
 * `metadata: { component: '<id>', fullPage: true }` mount a
 * registered React component instead of the generic view renderer.
 * The host shell maps the component id to a concrete page —
 * `discuss_inbox` resolves to `<InboxView/>` from the client
 * exports. Falls back to a 404 page if the host hasn't registered
 * the component, so manifest-only environments stay safe.
 */
export const menus: MenuDefinition[] = [
  // ───────────────────────── Inbox ────────────────────────────
  {
    name: 'Inbox',
    code: 'discuss_inbox_root',
    icon: 'inbox',
    sequence: 5,
    children: [
      // The three-pane custom inbox UI (ChannelRail + ConversationList + ConversationThread)
      { name: 'All inboxes', code: 'discuss_inbox', icon: 'inbox',
        sequence: 0, metadata: { component: 'discuss_inbox', fullPage: true } },
    ],
  },

  // ───────────────────── Conversations ────────────────────────
  {
    name: 'Conversations',
    code: 'discuss_conversations_root',
    icon: 'messages-square',
    sequence: 10,
    children: [
      { name: 'All conversations', code: 'discuss_conversations_all',
        model: 'discuss_conversations', view_type: 'list',  icon: 'list',          sequence: 10 },
      { name: 'My inbox',          code: 'discuss_conversations_mine',
        model: 'discuss_conversations', view_type: 'list',  icon: 'user',          sequence: 20,
        metadata: { defaultDomain: [['assignedUserId', '=', '{uid}']] } },
      { name: 'Unassigned',        code: 'discuss_conversations_unassigned',
        model: 'discuss_conversations', view_type: 'list',  icon: 'help-circle',   sequence: 30,
        metadata: { defaultDomain: [['assignedUserId', '=', null]] } },
      { name: 'Kanban',            code: 'discuss_conversations_kanban',
        model: 'discuss_conversations', view_type: 'kanban', icon: 'columns',      sequence: 40 },
      { name: 'Resolved',          code: 'discuss_conversations_resolved',
        model: 'discuss_conversations', view_type: 'list',  icon: 'check-circle',  sequence: 50,
        metadata: { defaultDomain: [['stage', '=', 'resolved']] } },
      { name: 'Messages',          code: 'discuss_messages_all',
        model: 'discuss_messages', view_type: 'list', icon: 'message-square', sequence: 60 },
    ],
  },

  // ─────────────────────── Channels ───────────────────────────
  // Mix of generic channels and the WhatsApp-specific phone-number
  // registry. Phone numbers live here (not under Configuration)
  // because users think of them as "the channel" — same UX shape
  // as Respond.io.
  {
    name: 'Channels',
    code: 'discuss_channels_root',
    icon: 'plug',
    sequence: 20,
    children: [
      { name: 'All channels',     code: 'discuss_channels',     model: 'discuss_channels', view_type: 'list',   icon: 'list',             sequence: 10 },
      { name: 'External',         code: 'discuss_channels_ext', model: 'discuss_channels', view_type: 'kanban', icon: 'arrow-left-right', sequence: 20,
        metadata: { defaultDomain: [['direction', '=', 'external']] } },
      { name: 'Internal',         code: 'discuss_channels_int', model: 'discuss_channels', view_type: 'kanban', icon: 'users',            sequence: 30,
        metadata: { defaultDomain: [['direction', '=', 'internal']] } },
      // ── INHERITED from discuss.whatsapp ─────────────────────
      // The WhatsApp submodule contributes one row per registered
      // phone number. Surfaced here because each phone number IS
      // a channel from the user's perspective.
      { name: 'WhatsApp phone numbers', code: 'discuss_wa_phone_numbers', model: 'wa_phone_numbers', view_type: 'list', icon: 'phone', sequence: 40 },
    ],
  },

  // ─────────────────────── Contacts ───────────────────────────
  {
    name: 'Contacts',
    code: 'discuss_contacts_root',
    icon: 'user-circle',
    sequence: 30,
    children: [
      // ── INHERITED from discuss.whatsapp ─────────────────────
      // WhatsApp peer profile cache. Generic contacts integration
      // (mapping to the workspace contact table) lives in the
      // contacts module — we just surface the WA-side cache here.
      { name: 'WhatsApp contacts', code: 'discuss_wa_contacts', model: 'wa_contacts', view_type: 'list', icon: 'message-circle', sequence: 10 },
    ],
  },

  // ─────────────────────── Templates ──────────────────────────
  // Templates + macros + saved filters live together because they
  // are all "reusable conversation content".
  {
    name: 'Templates',
    code: 'discuss_templates_root',
    icon: 'file-text',
    sequence: 40,
    children: [
      // Macros (generic canned replies, any channel)
      { name: 'Macros', code: 'discuss_macros', model: 'discuss_macros', view_type: 'list', icon: 'zap', sequence: 10 },
      // Saved filters
      { name: 'Inbox views', code: 'discuss_inbox_views', model: 'discuss_inbox_views', view_type: 'list', icon: 'bookmark', sequence: 20 },
      // ── INHERITED from discuss.whatsapp ─────────────────────
      // WhatsApp's first-class Meta-approved templates. Has its
      // own workflow (draft → submitted → approved | rejected).
      { name: 'WhatsApp templates', code: 'discuss_wa_templates', model: 'wa_templates', view_type: 'list', icon: 'message-circle', sequence: 30 },
    ],
  },

  // ─────────────────────── Teams ──────────────────────────────
  {
    name: 'Teams',
    code: 'discuss_teams_root',
    icon: 'users',
    sequence: 60,
    children: [
      { name: 'Teams',       code: 'discuss_teams',       model: 'discuss_teams',             view_type: 'list', icon: 'users-round',     sequence: 10 },
      { name: 'Memberships', code: 'discuss_memberships', model: 'discuss_team_memberships',  view_type: 'list', icon: 'user-plus',       sequence: 20 },
    ],
  },

  // ───────────────────── Configuration ────────────────────────
  // Low-frequency admin tasks. SLAs, media-asset lifecycle, raw
  // window debugging. Kept last with `sequence: 90` so it sits at
  // the bottom of the rail (matches Buildlish convention).
  {
    name: 'Configuration',
    code: 'discuss_config_root',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'SLAs',            code: 'discuss_slas',           model: 'discuss_slas', view_type: 'list', icon: 'timer',        sequence: 10 },
      // ── INHERITED from discuss.whatsapp ─────────────────────
      // Operational drill-down. Most users won't visit these —
      // they exist for support / debugging when a WhatsApp send
      // mysteriously fails or a window timer looks off.
      { name: 'WhatsApp conversation windows', code: 'discuss_wa_windows',         model: 'wa_conversation_windows',   view_type: 'list', icon: 'clock',       sequence: 50 },
      { name: 'WhatsApp media assets',         code: 'discuss_wa_media',           model: 'wa_media_assets',           view_type: 'list', icon: 'image',       sequence: 60 },
      { name: 'WhatsApp template components',  code: 'discuss_wa_template_parts',  model: 'wa_template_components',    view_type: 'list', icon: 'puzzle',      sequence: 70 },
    ],
  },
]

export default menus
