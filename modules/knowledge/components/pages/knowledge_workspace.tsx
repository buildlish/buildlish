'use client'

/**
 * `knowledge_workspace` page wrapper. Picked up by `pageRegistry`
 * Vite glob; menu manifest references this via
 * `metadata: { component: 'knowledge_workspace', fullPage: true }`.
 *
 * The 3-pane Obsidian-style canvas (entries list / force graph /
 * inspector) lives in `views/knowledge.tsx`.
 */
import { KnowledgeWorkspaceView } from '../../views/knowledge'

export default KnowledgeWorkspaceView
export const fullPage = true
