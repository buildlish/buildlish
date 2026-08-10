import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Yahya',
    code: 'yahya_root',
    icon: 'message-square-plus',
    sequence: 10,
    children: [
      // Chat surface (the assistant the user talks to).
      { name: 'Yahya',         code: 'yahya_home',          icon: 'sparkles',        sequence: 0,
        metadata: { component: 'yahya_assistant', fullPage: true } },
      // Build mode — IDE with browser + editor + preview.
      // Host must register `yahya_build_mode` to the BuildModeView
      // component from @buildlish/module-yahya/client for this to
      // render; falls through to the host's 404 otherwise.
      { name: 'Build mode',    code: 'yahya_build_mode',    icon: 'code-2',          sequence: 5,
        metadata: { component: 'yahya_build_mode', fullPage: true } },
    ],
  },
  {
    name: 'Authoring',
    code: 'yahya_authoring_root',
    icon: 'file-code-2',
    sequence: 15,
    children: [
      { name: 'Artifacts', code: 'yahya_artifacts', icon: 'file-code-2',  sequence: 10, model: 'yahya_artifacts',         view_type: 'list' },
      { name: 'Branches',  code: 'yahya_branches',  icon: 'git-branch',   sequence: 20, model: 'yahya_artifact_branches', view_type: 'list' },
      { name: 'Versions',  code: 'yahya_versions',  icon: 'history',      sequence: 30, model: 'yahya_artifact_versions', view_type: 'list' },
      { name: 'Previews',  code: 'yahya_previews',  icon: 'eye',          sequence: 40, model: 'yahya_preview_sessions',  view_type: 'list' },
    ],
  },
  {
    name: 'Conversations',
    code: 'yahya_conversations_root',
    icon: 'messages-square',
    sequence: 20,
    children: [
      { name: 'Channels',      code: 'yahya_channels',      icon: 'plug',           sequence: 10, model: 'yahya_channels',     view_type: 'list' },
      { name: 'Identities',    code: 'yahya_identities',    icon: 'user-check',     sequence: 20, model: 'yahya_identities',   view_type: 'list' },
      { name: 'Conversations', code: 'yahya_conversations', icon: 'messages-square', sequence: 30, model: 'yahya_conversations', view_type: 'list' },
      { name: 'Messages',      code: 'yahya_messages',      icon: 'message-square', sequence: 40, model: 'yahya_messages',     view_type: 'list' },
    ],
  },
]

export default menus
