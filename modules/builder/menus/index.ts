import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'AI Builder',
    code: 'builder_chat_menu',
    icon: 'sparkles',
    sequence: 1,
    metadata: { component: 'builder_chat', fullPage: true },
  },
  {
    name: 'Co-Pilot',
    code: 'builder_copilot_menu',
    icon: 'brain',
    sequence: 2,
    metadata: { component: 'builder_copilot', fullPage: true },
  },
  {
    name: 'Planner',
    code: 'builder_planner_menu',
    icon: 'clipboard-list',
    sequence: 3,
    metadata: { component: 'builder_planner', fullPage: true },
  },
  {
    name: 'Projects',
    code: 'builder_projects_group',
    icon: 'folder-code',
    sequence: 10,
    metadata: { defaultOpen: true },
    children: [
      { name: 'All Projects', code: 'builder_projects', model: 'BuilderProject', view_id: 'builderproject.list', view_type: 'list', icon: 'boxes', sequence: 1 },
      { name: 'Artifacts', code: 'builder_artifacts', model: 'BuilderArtifact', view_id: 'builderartifact.list', view_type: 'list', icon: 'file-code', sequence: 2 },
      { name: 'Deployments', code: 'builder_deployments', model: 'BuilderDeployment', view_id: 'builderdeployment.list', view_type: 'list', icon: 'rocket', sequence: 3 },
    ],
  },
  {
    name: 'History',
    code: 'builder_history_group',
    icon: 'history',
    sequence: 20,
    children: [
      { name: 'Conversations', code: 'builder_conversations', model: 'BuilderConversation', view_id: 'builderconversation.list', view_type: 'list', icon: 'message-square', sequence: 1 },
    ],
  },
  {
    name: 'MCP Servers',
    code: 'builder_mcp_menu',
    icon: 'server',
    sequence: 5,
    metadata: { component: 'mcp_generator', fullPage: true },
  },
  {
    name: 'Configuration',
    code: 'builder_config_group',
    icon: 'settings',
    sequence: 30,
    metadata: { defaultOpen: false },
    children: [
      { name: 'AI Providers', code: 'builder_providers', model: 'BuilderProvider', view_id: 'builderprovider.list', view_type: 'list', icon: 'brain', sequence: 1 },
      { name: 'Prompt Templates', code: 'builder_templates', model: 'BuilderTemplate', view_id: 'buildertemplate.list', view_type: 'list', icon: 'file-text', sequence: 2 },
    ],
  },
]
