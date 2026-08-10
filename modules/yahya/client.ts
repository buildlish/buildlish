/**
 * @buildlish/module-yahya/client — browser-safe exports.
 *
 * The top-level barrel (./index.ts) is server-side: it pulls in the
 * Yahya messaging gateway (Express router, channel adapters, model
 * registrations). Importing that from a Vite bundle crashes the page.
 *
 * This file re-exports ONLY the React components, hooks, and shared
 * types the host shell needs to render Yahya surfaces:
 *
 *   import { YahyaChatSurface, ModeSwitcher, useYahyaMode } from '@buildlish/module-yahya/client'
 */
export { YahyaChatSurface } from './components/shell/YahyaChatSurface'
export { YahyaChat } from './components/shell/YahyaChat'
export { ModeSwitcher } from './components/shell/ModeSwitcher'
export { ConversationSidebar } from './components/shell/ConversationSidebar'
export { AgentSelector } from './components/shell/AgentSelector'
export { AppMentions } from './components/shell/AppMentions'
export { MemoryTab } from './components/shell/MemoryTab'
export { useYahyaMode } from './hooks/useYahyaMode'
export type { YahyaMode } from './hooks/useYahyaMode'
export type { AppMentionItem } from './components/shell/AppMentions'

// ── Build mode (IDE shell + preview engine UI) ─────────────────
// Host registers `yahya_build_mode` to <BuildModeView/> via
// ComponentRegistry so the menu entry resolves to a page.
export { BuildModeView } from './views/build_mode'
export { ArtifactBrowser } from './components/build/ArtifactBrowser'
export { ArtifactEditor } from './components/build/ArtifactEditor'
export { PreviewPane } from './components/build/PreviewPane'
