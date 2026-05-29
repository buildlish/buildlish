/**
 * AssistantPanel — public exports.
 *
 * Mount once in the app shell:
 *
 *   import { AssistantPanel, AssistantTrigger } from '@buildlish/module-ai'
 *   <AssistantTrigger />
 *   <AssistantPanel />
 *
 * Open programmatically from anywhere:
 *
 *   import { openAssistant } from '@buildlish/module-ai'
 *   openAssistant({ withMessage: 'Summarise this invoice', context: { kind: 'record', id: 'INV-201' } })
 */
export { AssistantPanel } from './AssistantPanel'
export { AssistantTrigger } from './AssistantTrigger'
// Lower-level pieces — composable into custom surfaces (e.g. the
// full-bleed Yahya chat mode that replaces the workspace when the
// user toggles "Yahya" in the topbar).
export { ChatStream } from './ChatStream'
export { Composer } from './Composer'
export { WelcomeCard } from './WelcomeCard'
export { ArtifactCanvas } from './ArtifactCanvas'
export { useAssistant, openAssistant } from '../../hooks/useAssistant'
export type { AssistantModel, AssistantContext } from '../../hooks/useAssistant'
export type { Turn, Block, ArtifactBlock, ApprovalBlock, ToolCallBlock, ToolResultBlock } from './protocol'
// ToolRegistry now lives in services/ so the server can import it
// without dragging the React component tree into its watch graph.
// Re-exported here so existing import paths keep working.
export { ToolRegistry, bridgeMcpTools } from '../../services/ToolRegistry'
export type { ToolDefinition, ToolResult, ToolContext, ResolvedIdentity } from '../../services/ToolRegistry'
