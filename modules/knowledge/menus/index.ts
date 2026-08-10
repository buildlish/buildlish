import type { MenuDefinition } from '@buildlish/core'

/**
 * Knowledge menu — the unified graph + entries app.
 *
 * Custom view at `knowledge_workspace` mounts the three-pane
 * Obsidian-style shell (entries list / graph view / inspector)
 * via `metadata: { component: 'knowledge_workspace', fullPage: true }`.
 * The host shell maps the component id to `<KnowledgeWorkspaceView/>`
 * from `@buildlish/module-knowledge/client`.
 *
 * Below the canvas live the per-type model lists for power users
 * who want to filter / bulk-edit entries, strategies, playbooks,
 * etc. without going through the graph view.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Graph',
    code: 'knowledge_graph_root',
    icon: 'network',
    sequence: 5,
    children: [
      // The full Obsidian-style canvas
      { name: 'Workspace', code: 'knowledge_workspace', icon: 'sparkles',
        sequence: 0, metadata: { component: 'knowledge_workspace', fullPage: true } },
    ],
  },
  {
    name: 'Content',
    code: 'knowledge_content_root',
    icon: 'file-text',
    sequence: 10,
    children: [
      { name: 'Entries',     code: 'knowledge_entries',     model: 'knowledge_entries',     view_type: 'list',   icon: 'notebook-pen', sequence: 10 },
      { name: 'Collections', code: 'knowledge_collections', model: 'knowledge_collections', view_type: 'list',   icon: 'folder-tree',  sequence: 20 },
      { name: 'Tags',        code: 'knowledge_tags',        model: 'knowledge_tags',        view_type: 'list',   icon: 'tags',         sequence: 30 },
    ],
  },
  {
    name: 'Operations',
    code: 'knowledge_ops_root',
    icon: 'target',
    sequence: 20,
    children: [
      { name: 'Strategies', code: 'knowledge_strategies', model: 'knowledge_strategies', view_type: 'kanban', icon: 'target',       sequence: 10 },
      { name: 'Playbooks',  code: 'knowledge_playbooks',  model: 'knowledge_playbooks',  view_type: 'list',   icon: 'book-open',    sequence: 20 },
      { name: 'Reports',    code: 'knowledge_reports',    model: 'knowledge_reports',    view_type: 'list',   icon: 'file-bar-chart', sequence: 30 },
    ],
  },
  {
    name: 'Graph topology',
    code: 'knowledge_topology_root',
    icon: 'git-branch',
    sequence: 80,
    children: [
      // Power-user drill-down for the graph substrate. Most users
      // will never visit — the canvas above is the primary surface.
      { name: 'Nodes',          code: 'knowledge_nodes',           model: 'knowledge_nodes',            view_type: 'list', icon: 'circle',     sequence: 10 },
      { name: 'Links',          code: 'knowledge_links',           model: 'knowledge_links',            view_type: 'list', icon: 'link',       sequence: 20 },
      { name: 'Pinned examples',code: 'knowledge_pinned_examples', model: 'knowledge_pinned_examples',  view_type: 'list', icon: 'pin',        sequence: 30 },
    ],
  },
]

export default menus
