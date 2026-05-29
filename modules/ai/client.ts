/**
 * @buildlish/module-ai/client — browser-safe subset of the module.
 *
 * The top-level barrel (`./index.ts`) pulls in server-only code —
 * model registrations, LLM provider adapters, the MCP bridge, the
 * memory store. Importing that barrel from a Vite client bundle
 * crashes the page (Node-only deps, DB clients, fs access).
 *
 * This file re-exports ONLY the React components, hooks, and shared
 * types the host's frontend needs. Mount Yahya from here:
 *
 *   import { AssistantPanel, AssistantTrigger } from '@buildlish/module-ai/client'
 */
export {
  AssistantPanel,
  AssistantTrigger,
  ChatStream,
  Composer,
  WelcomeCard,
  ArtifactCanvas,
  useAssistant,
  openAssistant,
  ToolRegistry,
} from './components/AssistantPanel'

export type {
  AssistantModel,
  AssistantContext,
  Turn,
  Block,
  ArtifactBlock,
  ApprovalBlock,
  ToolCallBlock,
  ToolResultBlock,
  ToolDefinition,
  ToolResult,
  ToolContext,
  ResolvedIdentity,
} from './components/AssistantPanel'

// Live cursor overlay — mount AiCursorOverlay once at the shell root.
// The store + a window-level API let any tool / route drive it:
//   window.aiCursor.type('[data-field="name"]', 'John Doe')
export { AiCursorOverlay, useAiCursor } from './components/AiCursor'
export type { CursorAction } from './components/AiCursor'
