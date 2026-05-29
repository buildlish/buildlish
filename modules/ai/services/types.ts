/**
 * Provider-agnostic types for the AI harness.
 *
 * These are the *canonical* shapes that every LLM provider adapter
 * must speak. Providers translate to/from their vendor SDK at the
 * edges; everything inside the harness uses these.
 */

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolName?: string
  toolCallId?: string
  toolInput?: any
  /** For assistant messages that include tool calls (used by adapters
   *  to reconstruct the vendor's specific tool-use envelope). */
  toolUses?: Array<{ id: string; name: string; input: any }>
}

export interface AIToolDefinition {
  name: string
  description: string
  inputSchema: Record<string, any>
}

export interface AICompletionOptions {
  messages: AIMessage[]
  maxTokens?: number
  temperature?: number
  tools?: AIToolDefinition[]
  stream?: boolean
  /** Tag passed through to the provider for cost/usage attribution. */
  attribution?: { tenantId?: string; userId?: string; runId?: string }
}

export interface AICompletionResult {
  content: string
  toolCalls?: Array<{ id: string; name: string; input: Record<string, any> }>
  tokensUsed: { input: number; output: number; total: number }
  finishReason: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop'
}

export interface AIStreamChunk {
  type: 'text' | 'tool_use_start' | 'tool_use_input' | 'tool_use_end' | 'message_done' | 'error'
  content?: string
  toolCallId?: string
  toolName?: string
  toolInput?: string
  tokensUsed?: { input: number; output: number; total: number }
  error?: string
}

/**
 * What every LLM provider adapter must implement. Adapters are
 * constructed by a factory registered in LLMProviderRegistry.
 */
export interface AIProviderInterface {
  readonly providerName: string
  readonly model: string
  complete(options: AICompletionOptions): Promise<AICompletionResult>
  stream(options: AICompletionOptions): AsyncGenerator<AIStreamChunk>
  validateConnection(): Promise<boolean>
}

/**
 * Inputs the registry hands to a provider factory when materialising
 * an adapter from a LlmProvider row + decrypted credential.
 */
export interface LLMProviderConstructorArgs {
  apiKey: string | null
  model: string
  maxTokens: number
  temperature: number
  baseUrl?: string | null
  options?: Record<string, any> | null
}

export type LLMProviderFactory = (args: LLMProviderConstructorArgs) => AIProviderInterface
