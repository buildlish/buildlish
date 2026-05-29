/**
 * Composer — turns natural-language into Mosaic (live UI) responses.
 *
 *   import { ComposerEngine, registerBuiltinComposerTools } from '@buildlish/core'
 *   registerBuiltinComposerTools()
 *   const engine = new ComposerEngine()
 *   const { message } = await engine.compose({ prompt: 'show overdue invoices' })
 *
 * Provider-agnostic LLM (Anthropic / OpenAI / OpenAI-compatible / mock).
 * Pure TypeScript — no SDK dependencies.
 */
export { ComposerEngine } from './ComposerEngine'
export type { ComposeOptions, ComposeResult, ComposerEngineOptions, ComposerStreamChunk } from './ComposerEngine'

export { LLMClient } from './LLMClient'
export type {
  LLMClientOptions, LLMRequest, LLMResponse, LLMMessage, LLMRole,
  LLMTool, LLMToolCall, LLMStreamChunk, LLMContentPart,
} from './LLMClient'

export {
  registerComposerTool, unregisterComposerTool, listComposerTools,
  getComposerTool, toolsForLLM,
} from './tools'
export type { ComposerTool, ComposerToolContext } from './tools'

export { registerBuiltinComposerTools, bridgeMcpTools } from './builtinTools'
export { buildMosaicSystemPrompt } from './systemPrompt'
export type { SystemPromptOptions } from './systemPrompt'
export { mountComposerRouter } from './router'
export type { MountComposerOptions } from './router'
