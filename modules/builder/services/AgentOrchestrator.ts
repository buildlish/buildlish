import { logger, ModelRegistry, buildAgentGraph, createInitialState, routerNode, type AgentState } from '@buildlish/core'
import { AIProviderService, type AIMessage, type AIToolDefinition, type AICompletionResult, type AIStreamChunk } from './AIProviderService'
import { BaseSkill, type AgentContext, type SkillResult } from '../skills/BaseSkill'
import { ModelSkill } from '../skills/ModelSkill'
import { ViewSkill } from '../skills/ViewSkill'
import { MenuSkill } from '../skills/MenuSkill'
import { ManifestSkill } from '../skills/ManifestSkill'
import { ActionSkill } from '../skills/ActionSkill'
import { DataSkill } from '../skills/DataSkill'
import { DashboardSkill } from '../skills/DashboardSkill'
import { I18nSkill } from '../skills/I18nSkill'
import { ViewExtensionSkill } from '../skills/ViewExtensionSkill'
import { RouteSkill } from '../skills/RouteSkill'
import { CronSkill } from '../skills/CronSkill'
import { ModelExtensionSkill } from '../skills/ModelExtensionSkill'
import { MCPServerSkill } from '../skills/MCPServerSkill'
import { ApprovalSkill } from '../skills/ApprovalSkill'
import { PlannerSkill } from '../skills/PlannerSkill'
import { BuilderConversation } from '../models/BuilderConversation.model'
import { BuilderMessage } from '../models/BuilderMessage.model'
import { BuilderArtifact } from '../models/BuilderArtifact.model'
import { BuilderProject } from '../models/BuilderProject.model'
import { buildSystemPrompt, buildSummaryPrompt } from '../prompts/system'

export interface AgentResponse {
  content: string
  artifacts: Array<{
    type: string
    name: string
    filePath: string
    content: string
    language: string
  }>
  context: AgentContext
  tokensUsed: number
}

/**
 * Maximum number of raw messages to keep before triggering compression.
 * Beyond this, older messages are summarized into a single summary block.
 */
const COMPRESSION_THRESHOLD = 16

/**
 * After compression, keep only the last N messages plus the summary.
 */
const KEEP_RECENT_AFTER_COMPRESSION = 6

export class AgentOrchestrator {
  private skills = new Map<string, BaseSkill>()
  private agentGraph = buildAgentGraph()

  constructor() {
    this.registerSkills()
  }

  private registerSkills(): void {
    const skills: BaseSkill[] = [
      new ModelSkill(),
      new ViewSkill(),
      new MenuSkill(),
      new ManifestSkill(),
      new ActionSkill(),
      new DataSkill(),
      new DashboardSkill(),
      new I18nSkill(),
      new ViewExtensionSkill(),
      new RouteSkill(),
      new CronSkill(),
      new ModelExtensionSkill(),
      new MCPServerSkill(),
      new ApprovalSkill(),
      new PlannerSkill(),
    ]
    for (const skill of skills) {
      this.skills.set(skill.name, skill)
    }
  }

  // ─── Multi-Agent Graph Routing ──────────────────────────────

  /**
   * Route a message through the multi-agent graph.
   * Classifies intent, picks the right specialized agent (CRM, Sales, Analyst),
   * and returns the enriched state with tools, context, and system prompts.
   *
   * For 'builder' intent, falls through to the existing processMessage/processMessageStream.
   */
  async routeToAgent(userMessage: string): Promise<AgentState> {
    const initialState = createInitialState(userMessage)

    // Run just the router to classify intent without executing the full graph
    const routerResult = await routerNode(initialState)
    const routedState: AgentState = { ...initialState, ...routerResult }

    // If it's a builder request, return early — caller will use processMessage
    if (routedState.targetAgent === 'builder') {
      return routedState
    }

    // Run the full graph for non-builder requests
    const finalState = await this.agentGraph.invoke(initialState, {
      maxSteps: 10,
      onNodeStart: (node) => {
        logger.info(`AgentGraph: entering node "${node}"`)
      },
    })

    return finalState
  }

  /**
   * Stream through the agent graph, yielding state after each node.
   * Useful for showing routing/agent progress in the UI.
   */
  async *streamAgentGraph(userMessage: string): AsyncGenerator<{ node: string; state: AgentState }> {
    const initialState = createInitialState(userMessage)

    for await (const step of this.agentGraph.stream(initialState, { maxSteps: 10 })) {
      yield step
    }
  }

  // ─── Non-streaming agent loop ──────────────────────────────

  async processMessage(
    conversationId: string,
    userMessage: string,
    providerId?: string
  ): Promise<AgentResponse> {
    const conversation = await BuilderConversation.findById(conversationId) as any
    if (!conversation) throw new Error('Conversation not found')

    const context: AgentContext = conversation.agentContext || this.createEmptyContext()
    const allArtifacts: AgentResponse['artifacts'] = []
    let totalTokens = 0

    // Get existing messages for history
    const existingMessages = await BuilderMessage.findAll({
      where: { conversationId },
      orderBy: [{ field: 'sequence', direction: 'ASC' }] as any,
    }) as any[]

    // Build message history with compression
    const messages: AIMessage[] = [
      { role: 'system', content: buildSystemPrompt(context) },
    ]

    const history = await this.buildMessageHistory(existingMessages, context, providerId)
    messages.push(...history)

    // Add new user message
    messages.push({ role: 'user', content: userMessage })

    // Save user message
    const nextSeq = (conversation.messageCount || 0) + 1
    await BuilderMessage.create({
      conversationId,
      role: 'user',
      content: userMessage,
      sequence: nextSeq,
    })

    // Build tools from skills
    const tools = this.buildTools()

    // Agent loop (max 10 iterations to prevent infinite loops)
    let response: AICompletionResult | null = null
    let finalContent = ''
    let currentMessages = [...messages]
    const MAX_ITERATIONS = 10

    let noToolCallStreak = 0

    for (let i = 0; i < MAX_ITERATIONS; i++) {
      response = await AIProviderService.complete(providerId, {
        messages: currentMessages,
        tools,
      })

      totalTokens += response.tokensUsed.total

      // If no tool calls: check if we should continue or stop
      if (!response.toolCalls?.length) {
        finalContent = response.content
        const stillMissing = this.getMissingComponents(context)
        if (stillMissing.length > 0) {
          noToolCallStreak++
          if (noToolCallStreak >= 3) {
            const autoArtifacts = await this.autoGenerateRemaining(context, conversationId, nextSeq + i + 1)
            allArtifacts.push(...autoArtifacts)
            break
          }
          if (noToolCallStreak >= 2) {
            currentMessages = [
              { role: 'system', content: 'You are a code generation agent. Your ONLY job is to call the provided tools with correct parameters. Do NOT output any text. ONLY call tools.' },
              { role: 'user', content: this.buildForcedGenerationPrompt(context, stillMissing) },
            ]
          } else {
            currentMessages.push({ role: 'assistant', content: response.content || '' })
            currentMessages.push({
              role: 'user',
              content: `[SYSTEM] Module is INCOMPLETE. You MUST still generate: ${stillMissing.join(', ')}. Call the tools NOW — do NOT explain, just call.`,
            })
          }
          continue
        }
        break
      }

      noToolCallStreak = 0

      if (response.content) {
        finalContent += response.content + '\n\n'
      }

      // Execute each tool call and collect results
      const toolResults = await this.executeToolCalls(
        response.toolCalls, context, conversationId, nextSeq + i + 1
      )
      allArtifacts.push(...toolResults.artifacts)

      if (toolResults.projectCodeChanged) {
        await this.autoRenameConversation(conversationId, context)
      }

      // Feed back: ONE assistant message with toolUses, then tool result messages
      currentMessages.push({
        role: 'assistant',
        content: response.content || '',
        toolUses: response.toolCalls.map(tc => ({ id: tc.id, name: tc.name, input: tc.input })),
      })
      for (const tr of toolResults.results) {
        currentMessages.push({
          role: 'tool',
          toolCallId: tr.toolCallId,
          content: tr.content,
        })
      }

      // Inject completeness reminder or auto-generate if stuck
      const missing = this.getMissingComponents(context)
      if (missing.length > 0) {
        if (noToolCallStreak >= 3) {
          const autoArtifacts = await this.autoGenerateRemaining(context, conversationId, nextSeq + i + 1)
          allArtifacts.push(...autoArtifacts)
          break
        }
        if (noToolCallStreak >= 2) {
          currentMessages = [
            { role: 'system', content: 'You are a code generation agent. Your ONLY job is to call the provided tools with correct parameters. Do NOT output any text. ONLY call tools.' },
            { role: 'user', content: this.buildForcedGenerationPrompt(context, missing) },
          ]
        } else {
          currentMessages.push({
            role: 'user',
            content: `[SYSTEM] Module is INCOMPLETE. Still need: ${missing.join(', ')}. Continue calling tools — do NOT stop.`,
          })
        }
      }
    }

    // Save assistant response
    await BuilderMessage.create({
      conversationId,
      role: 'assistant',
      content: finalContent,
      tokensUsed: totalTokens,
      artifacts: allArtifacts.map(a => ({ type: a.type, name: a.name, filePath: a.filePath })),
      sequence: nextSeq + MAX_ITERATIONS + 1,
    })

    // Update conversation context and stats
    await BuilderConversation.update(conversationId, {
      agentContext: context,
      totalTokens: (conversation.totalTokens || 0) + totalTokens,
      messageCount: (conversation.messageCount || 0) + 2,
    })

    // Save artifacts to DB
    if (context.projectCode && allArtifacts.length > 0) {
      await this.saveArtifactsToProject(context.projectCode, conversationId, allArtifacts)
    }

    return {
      content: finalContent,
      artifacts: allArtifacts,
      context,
      tokensUsed: totalTokens,
    }
  }

  // ─── Streaming agent with full tool loop ─────────────────────

  async *processMessageStream(
    conversationId: string,
    userMessage: string,
    providerId?: string
  ): AsyncGenerator<AIStreamChunk & { artifacts?: AgentResponse['artifacts'] }> {
    const conversation = await BuilderConversation.findById(conversationId) as any
    if (!conversation) throw new Error('Conversation not found')

    const context: AgentContext = conversation.agentContext || this.createEmptyContext()

    const existingMessages = await BuilderMessage.findAll({
      where: { conversationId },
      orderBy: [{ field: 'sequence', direction: 'ASC' }] as any,
    }) as any[]

    let currentMessages: AIMessage[] = [
      { role: 'system', content: buildSystemPrompt(context) },
    ]

    const history = await this.buildMessageHistory(existingMessages, context, providerId)
    currentMessages.push(...history)
    currentMessages.push({ role: 'user', content: userMessage })

    // Save user message
    let seqCounter = (conversation.messageCount || 0) + 1
    await BuilderMessage.create({
      conversationId,
      role: 'user',
      content: userMessage,
      sequence: seqCounter++,
    })

    const tools = this.buildTools()
    let fullContent = ''
    let totalTokens = 0
    const allArtifacts: AgentResponse['artifacts'] = []
    const MAX_ITERATIONS = 10

    let noToolCallStreak = 0

    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
      // Stream the AI response
      const pendingToolCalls: Array<{ id: string; name: string; input: string }> = []
      let iterationContent = ''

      for await (const chunk of AIProviderService.stream(providerId, { messages: currentMessages, tools })) {
        if (chunk.type === 'text' && chunk.content) {
          iterationContent += chunk.content
        }
        if (chunk.type === 'tool_use_start') {
          pendingToolCalls.push({ id: chunk.toolCallId || '', name: chunk.toolName || '', input: '' })
        }
        if (chunk.type === 'tool_use_input' && pendingToolCalls.length > 0) {
          pendingToolCalls[pendingToolCalls.length - 1].input += chunk.toolInput || ''
        }
        if (chunk.type === 'tool_use_end' && chunk.toolInput) {
          const tc = pendingToolCalls.find(t => t.id === chunk.toolCallId)
          if (tc) tc.input = chunk.toolInput
        }
        if (chunk.tokensUsed) {
          totalTokens += chunk.tokensUsed.total
        }
        if (chunk.type === 'text') {
          yield chunk
        }
      }

      fullContent += iterationContent

      // No tool calls — check if module is complete
      if (pendingToolCalls.length === 0) {
        const stillMissing = this.getMissingComponents(context)
        if (stillMissing.length > 0) {
          noToolCallStreak++

          // After 3 failed attempts, bypass the LLM and auto-generate remaining
          if (noToolCallStreak >= 3) {
            yield { type: 'text', content: '\n\u26A1 Auto-generating remaining components...\n' } as any
            const autoArtifacts = await this.autoGenerateRemaining(context, conversationId, seqCounter)
            for (const a of autoArtifacts) {
              allArtifacts.push(a)
              seqCounter++
              yield { type: 'text', content: `\n\u2705 Auto-generated: **${a.name}** \u2192 \`${a.filePath}\`\n`, artifacts: [a] } as any
            }
            break
          }

          yield { type: 'text', content: `\n\u26A0\uFE0F Module incomplete — still need: ${stillMissing.join(', ')}. Continuing...\n` } as any

          if (noToolCallStreak >= 2) {
            // Use minimal system prompt to maximize tool-calling compliance
            currentMessages = [
              { role: 'system', content: 'You are a code generation agent. Your ONLY job is to call the provided tools with correct parameters. Do NOT output any text. ONLY call tools.' },
              { role: 'user', content: this.buildForcedGenerationPrompt(context, stillMissing) },
            ]
          } else {
            currentMessages.push({ role: 'assistant', content: iterationContent || '' })
            currentMessages.push({
              role: 'user',
              content: `[SYSTEM] Module is INCOMPLETE. You MUST still generate: ${stillMissing.join(', ')}. Call the tools NOW — do NOT explain, just call.`,
            })
          }
          continue
        }
        break
      }

      // noToolCallStreak is reset below only if at least one tool succeeded

      // Execute all tool calls
      const parsedInputs: Array<{ id: string; name: string; input: any }> = []
      const toolResults: Array<{ toolCallId: string; content: string }> = []

      for (const tc of pendingToolCalls) {
        let input: any
        try {
          input = JSON.parse(tc.input || '{}')
        } catch (parseError: any) {
          logger.error(`Failed to parse tool input for ${tc.name}: ${parseError.message}`)
          parsedInputs.push({ id: tc.id, name: tc.name, input: {} })
          toolResults.push({
            toolCallId: tc.id,
            content: JSON.stringify({ error: `Invalid tool input: ${parseError.message}` }),
          })
          continue
        }
        parsedInputs.push({ id: tc.id, name: tc.name, input })

        const skill = this.skills.get(tc.name)
        if (!skill) {
          toolResults.push({
            toolCallId: tc.id,
            content: JSON.stringify({ error: `Unknown tool: ${tc.name}` }),
          })
          continue
        }

        yield { type: 'text', content: `\n\uD83D\uDD27 Running **${tc.name}**...\n` } as any

        try {
          const result: SkillResult = await skill.execute(input, context)

          if (result.artifacts) {
            allArtifacts.push(...result.artifacts)
            for (const a of result.artifacts) {
              yield {
                type: 'text',
                content: `\n\u2705 Generated ${a.type}: **${a.name}** \u2192 \`${a.filePath}\`\n`,
                artifacts: [a],
              } as any
            }
          }

          if (result.contextUpdates) {
            Object.assign(context, result.contextUpdates)
            if (result.contextUpdates.projectCode) {
              await this.autoRenameConversation(conversationId, context)
            }
          }

          await BuilderMessage.create({
            conversationId,
            role: 'tool',
            content: result.message || 'Tool executed',
            toolName: tc.name,
            toolInput: input,
            toolOutput: { success: result.success, message: result.message },
            skillUsed: tc.name,
            artifacts: result.artifacts?.map(a => ({ type: a.type, name: a.name, filePath: a.filePath })),
            sequence: seqCounter++,
          })

          const pendingWork = this.getMissingComponents(context)
          toolResults.push({
            toolCallId: tc.id,
            content: JSON.stringify({
              success: result.success,
              message: result.message,
              ...(pendingWork.length > 0 ? { still_needed: pendingWork } : {}),
            }),
          })
        } catch (error: any) {
          logger.error(`Stream skill error: ${tc.name}`, error)
          toolResults.push({
            toolCallId: tc.id,
            content: JSON.stringify({ error: error.message }),
          })
        }
      }

      // Reset noToolCallStreak only if at least one tool succeeded
      const anyToolSucceeded = toolResults.some(tr => {
        try { return JSON.parse(tr.content).success === true } catch { return false }
      })
      if (anyToolSucceeded) {
        noToolCallStreak = 0
      } else {
        noToolCallStreak++
      }

      // Feed back tool results
      currentMessages.push({
        role: 'assistant',
        content: iterationContent || '',
        toolUses: parsedInputs,
      })
      for (const tr of toolResults) {
        currentMessages.push({
          role: 'tool',
          toolCallId: tr.toolCallId,
          content: tr.content,
        })
      }

      // Inject completeness reminder — use forced prompt or auto-generate if stuck
      const missing = this.getMissingComponents(context)
      if (missing.length > 0) {
        if (noToolCallStreak >= 3) {
          yield { type: 'text', content: '\n\u26A1 Auto-generating remaining components...\n' } as any
          const autoArtifacts = await this.autoGenerateRemaining(context, conversationId, seqCounter)
          for (const a of autoArtifacts) {
            allArtifacts.push(a)
            seqCounter++
            yield { type: 'text', content: `\n\u2705 Auto-generated: **${a.name}** \u2192 \`${a.filePath}\`\n`, artifacts: [a] } as any
          }
          break
        }
        if (noToolCallStreak >= 2) {
          currentMessages = [
            { role: 'system', content: 'You are a code generation agent. Your ONLY job is to call the provided tools with correct parameters. Do NOT output any text. ONLY call tools.' },
            { role: 'user', content: this.buildForcedGenerationPrompt(context, missing) },
          ]
        } else {
          currentMessages.push({
            role: 'user',
            content: `[SYSTEM] Module is INCOMPLETE. Still need: ${missing.join(', ')}. Call the required tools NOW to generate them.`,
          })
        }
      }

      yield { type: 'text', content: '\n' } as any
    }

    // Final summary
    if (allArtifacts.length > 0) {
      yield {
        type: 'text',
        content: `\n\n\uD83D\uDCE6 **${allArtifacts.length} files generated.** Click Deploy to install the module.`,
      } as any
    }

    // Save assistant message
    await BuilderMessage.create({
      conversationId,
      role: 'assistant',
      content: fullContent,
      tokensUsed: totalTokens,
      artifacts: allArtifacts.map(a => ({ type: a.type, name: a.name, filePath: a.filePath })),
      sequence: seqCounter++,
    })

    // Update conversation
    await BuilderConversation.update(conversationId, {
      agentContext: context,
      totalTokens: (conversation.totalTokens || 0) + totalTokens,
      messageCount: seqCounter - 1,
    })

    // Save artifacts to project
    if (context.projectCode && allArtifacts.length > 0) {
      await this.saveArtifactsToProject(context.projectCode, conversationId, allArtifacts)
    }
  }

  // ─── Message History with Compression ─────────────────────────

  /**
   * Build message history from DB messages, compressing old messages
   * into a summary when the conversation gets long. This prevents
   * context window overflow and reduces token costs.
   *
   * Inspired by bolt.new's chat summarization pattern:
   * - Under threshold: include all messages raw
   * - Over threshold: summarize old messages, keep recent ones
   */
  private async buildMessageHistory(
    existingMessages: any[],
    context: AgentContext,
    providerId?: string
  ): Promise<AIMessage[]> {
    // Filter to user/assistant messages (skip tool messages for history — they're verbose)
    const conversationMessages = existingMessages.filter(
      m => m.role === 'user' || m.role === 'assistant'
    )

    // Under threshold: use raw messages (last 20 to stay safe)
    if (conversationMessages.length <= COMPRESSION_THRESHOLD) {
      return conversationMessages.slice(-20).map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content || '',
      }))
    }

    // Over threshold: compress older messages into a summary
    logger.info(`Compressing conversation history: ${conversationMessages.length} messages (threshold: ${COMPRESSION_THRESHOLD})`)

    const oldMessages = conversationMessages.slice(0, -KEEP_RECENT_AFTER_COMPRESSION)
    const recentMessages = conversationMessages.slice(-KEEP_RECENT_AFTER_COMPRESSION)

    // Try LLM-based summarization
    let summary: string
    try {
      summary = await this.summarizeMessages(oldMessages, context, providerId)
    } catch (error: any) {
      // Fallback: simple truncation-based summary
      logger.warn(`LLM summarization failed, using fallback: ${error.message}`)
      summary = this.fallbackSummary(oldMessages, context)
    }

    // Build compressed history: summary as first user message, then recent messages
    const history: AIMessage[] = [
      {
        role: 'user',
        content: `[CONVERSATION SUMMARY — earlier messages compressed]\n${summary}`,
      },
      {
        role: 'assistant',
        content: 'Understood. I have the full context from our earlier conversation. Let me continue where we left off.',
      },
    ]

    for (const m of recentMessages) {
      history.push({
        role: m.role as 'user' | 'assistant',
        content: m.content || '',
      })
    }

    return history
  }

  /**
   * Use the AI to compress old messages into a structured summary.
   * Uses a smaller/faster call since this is a utility operation.
   */
  private async summarizeMessages(
    messages: any[],
    context: AgentContext,
    providerId?: string
  ): Promise<string> {
    const summaryMessages: AIMessage[] = [
      {
        role: 'user',
        content: buildSummaryPrompt(
          messages.map(m => ({ role: m.role, content: m.content || '' })),
          context
        ),
      },
    ]

    const result = await AIProviderService.complete(providerId, {
      messages: summaryMessages,
      maxTokens: 1024,
      temperature: 0.3,
    })

    return result.content
  }

  /**
   * Fallback summary when LLM summarization fails.
   * Extracts key information without an LLM call.
   */
  private fallbackSummary(messages: any[], context: AgentContext): string {
    const parts: string[] = []

    if (context.projectCode) {
      parts.push(`Project: ${context.projectCode}`)
    }
    if (context.models.length) {
      parts.push(`Models built: ${context.models.map(m => `${m.className} (${m.tableName})`).join(', ')}`)
    }
    if (context.views.length) {
      parts.push(`Views built: ${context.views.map(v => v.id).join(', ')}`)
    }
    if (context.menus.length) {
      parts.push(`Menus: ${context.menus.length} group(s)`)
    }
    if (context.decisions.length) {
      parts.push(`Decisions: ${context.decisions.join('; ')}`)
    }

    // Extract user messages to capture requirements
    const userMsgs = messages.filter(m => m.role === 'user').map(m => m.content || '')
    if (userMsgs.length > 0) {
      parts.push(`\nUser requirements (from ${userMsgs.length} earlier messages):`)
      // Take first and last user messages as bookends
      parts.push(`- Initial request: "${userMsgs[0].slice(0, 200)}${userMsgs[0].length > 200 ? '...' : ''}"`)
      if (userMsgs.length > 1) {
        const last = userMsgs[userMsgs.length - 1]
        parts.push(`- Most recent: "${last.slice(0, 200)}${last.length > 200 ? '...' : ''}"`)
      }
    }

    return parts.join('\n')
  }

  // ─── Tool Execution ───────────────────────────────────────────

  /**
   * Execute tool calls from the AI response, collecting results and artifacts.
   */
  private async executeToolCalls(
    toolCalls: Array<{ id: string; name: string; input: Record<string, any> }>,
    context: AgentContext,
    conversationId: string,
    startSequence: number
  ): Promise<{
    results: Array<{ toolCallId: string; content: string }>
    artifacts: AgentResponse['artifacts']
    projectCodeChanged: boolean
  }> {
    const results: Array<{ toolCallId: string; content: string }> = []
    const artifacts: AgentResponse['artifacts'] = []
    let projectCodeChanged = false

    for (const toolCall of toolCalls) {
      const skill = this.skills.get(toolCall.name)
      if (!skill) {
        results.push({
          toolCallId: toolCall.id,
          content: JSON.stringify({ error: `Unknown tool: ${toolCall.name}` }),
        })
        continue
      }

      try {
        const result: SkillResult = await skill.execute(toolCall.input, context)

        if (result.artifacts) {
          artifacts.push(...result.artifacts)
        }
        if (result.contextUpdates) {
          Object.assign(context, result.contextUpdates)
          if (result.contextUpdates.projectCode) {
            projectCodeChanged = true
          }
        }

        await BuilderMessage.create({
          conversationId,
          role: 'tool',
          content: result.message || 'Tool executed successfully',
          toolName: toolCall.name,
          toolInput: toolCall.input,
          toolOutput: { success: result.success, message: result.message },
          skillUsed: toolCall.name,
          artifacts: result.artifacts?.map(a => ({ type: a.type, name: a.name, filePath: a.filePath })),
          sequence: startSequence,
        })
        startSequence++

        const pendingWork = this.getMissingComponents(context)
        results.push({
          toolCallId: toolCall.id,
          content: JSON.stringify({
            success: result.success,
            message: result.message,
            ...(pendingWork.length > 0 ? { still_needed: pendingWork } : {}),
          }),
        })
      } catch (error: any) {
        logger.error(`Skill execution error: ${toolCall.name}`, error)
        results.push({
          toolCallId: toolCall.id,
          content: JSON.stringify({ error: error.message }),
        })
      }
    }

    return { results, artifacts, projectCodeChanged }
  }

  // ─── Helpers ────────────────────────────────────────────────

  private buildTools(): AIToolDefinition[] {
    return Array.from(this.skills.values()).map(skill => ({
      name: skill.name,
      description: skill.description,
      inputSchema: skill.inputSchema,
    }))
  }

  private createEmptyContext(): AgentContext {
    const existingModels = Array.from(ModelRegistry.getAllModels().keys())
    return {
      models: [],
      views: [],
      menus: [],
      actions: [],
      dataFiles: [],
      viewExtensions: [],
      modelExtensions: [],
      routes: [],
      crons: [],
      decisions: [],
      existingModules: [],
      existingModels,
    }
  }

  /**
   * Build a focused prompt when the AI repeatedly fails to call tools.
   * Provides explicit instructions for each missing component.
   */
  private buildForcedGenerationPrompt(context: AgentContext, missing: string[]): string {
    const parts: string[] = [
      `Module "${context.projectCode}" is incomplete. Call these tools NOW:\n`,
    ]

    for (const item of missing) {
      if (item.includes('views for')) {
        const modelMatch = item.match(/views for (\w+)/)
        if (modelMatch) {
          const model = context.models.find(m => m.className === modelMatch[1])
          if (model) {
            const skipFields = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'tenantId', 'deletedAt'])
            const fieldNames = Object.keys(model.fields || {}).filter(k => !skipFields.has(k))
            parts.push(`>> Call generate_views:`)
            parts.push(`   modelClassName: "${model.className}"`)
            parts.push(`   modelTableName: "${model.tableName}"`)
            parts.push(`   moduleCode: "${context.projectCode}"`)
            parts.push(`   Fields to include: ${fieldNames.join(', ')}`)
            // Highlight FK fields that need many2one
            for (const [name, def] of Object.entries(model.fields || {}) as [string, any][]) {
              if (def.type === 'uuid' && def.reference?.table) {
                parts.push(`   IMPORTANT: ${name} must use type "many2one" with relation "${def.reference.table}" in views`)
              }
            }
          }
        }
      } else if (item.includes('menus')) {
        parts.push(`>> Call generate_menus with a navigation hierarchy:`)
        for (const model of context.models) {
          parts.push(`   - ${model.className} -> view_id: "${model.className.toLowerCase()}.list"`)
        }
      } else if (item.includes('models')) {
        parts.push(`>> Call generate_model for each entity`)
      }
    }

    return parts.join('\n')
  }

  /**
   * Auto-rename conversation to reflect the module being built.
   */
  private async autoRenameConversation(conversationId: string, context: AgentContext): Promise<void> {
    if (!context.projectCode) return
    const conv = await BuilderConversation.findById(conversationId) as any
    if (!conv) return
    if (conv.title && conv.title !== 'New Module' && conv.title !== 'New Conversation') return
    const readable = context.projectCode
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
    await BuilderConversation.update(conversationId, { title: readable })
  }

  private getMissingComponents(context: AgentContext): string[] {
    const missing: string[] = []

    if (context.models.length === 0) {
      missing.push('models (use generate_model for each entity)')
    }

    if (context.models.length > 0) {
      const viewModels = new Set(context.views.map(v => v.id.split('.')[0]))
      for (const model of context.models) {
        const viewKey = model.className.toLowerCase()
        if (!viewModels.has(viewKey)) {
          missing.push(`views for ${model.className} (use generate_views)`)
        }
      }
    }

    if (context.menus.length === 0 && context.models.length > 0) {
      missing.push('menus (use generate_menus to create the navigation)')
    }

    return missing
  }

  // ─── Auto-Generation Fallback ──────────────────────────────────
  // When the LLM repeatedly fails to call tools, directly invoke
  // skills to generate the remaining views and menus.

  private async autoGenerateRemaining(
    context: AgentContext,
    conversationId: string,
    startSeq: number
  ): Promise<AgentResponse['artifacts']> {
    const artifacts: AgentResponse['artifacts'] = []
    let seq = startSeq

    // Auto-generate missing views
    const viewModels = new Set(context.views.map(v => v.id.split('.')[0]))
    for (const model of context.models) {
      const viewKey = model.className.toLowerCase()
      if (viewModels.has(viewKey)) continue

      const input = this.buildAutoViewInput(model, context)
      const viewSkill = this.skills.get('generate_views')!
      try {
        const result = await viewSkill.execute(input, context)
        if (result.success && result.artifacts) {
          artifacts.push(...result.artifacts)
          if (result.contextUpdates) Object.assign(context, result.contextUpdates)
          await BuilderMessage.create({
            conversationId,
            role: 'tool',
            content: result.message || 'Auto-generated views',
            toolName: 'generate_views',
            toolInput: input,
            toolOutput: { success: true, message: result.message },
            skillUsed: 'generate_views',
            artifacts: result.artifacts.map(a => ({ type: a.type, name: a.name, filePath: a.filePath })),
            sequence: seq++,
          })
        }
      } catch (error: any) {
        logger.error(`Auto-generate views failed for ${model.className}`, error)
      }
    }

    // Auto-generate menus if missing
    if (context.menus.length === 0 && context.models.length > 0) {
      const input = this.buildAutoMenuInput(context)
      const menuSkill = this.skills.get('generate_menus')!
      try {
        const result = await menuSkill.execute(input, context)
        if (result.success && result.artifacts) {
          artifacts.push(...result.artifacts)
          if (result.contextUpdates) Object.assign(context, result.contextUpdates)
          await BuilderMessage.create({
            conversationId,
            role: 'tool',
            content: result.message || 'Auto-generated menus',
            toolName: 'generate_menus',
            toolInput: input,
            toolOutput: { success: true, message: result.message },
            skillUsed: 'generate_menus',
            artifacts: result.artifacts.map(a => ({ type: a.type, name: a.name, filePath: a.filePath })),
            sequence: seq++,
          })
        }
      } catch (error: any) {
        logger.error('Auto-generate menus failed', error)
      }
    }

    return artifacts
  }

  private buildAutoViewInput(model: AgentContext['models'][0], context: AgentContext): Record<string, any> {
    const listFields: Record<string, any> = {}
    const formFields: Record<string, any> = {}
    const headerFields: string[] = []
    const tabFields: string[] = []

    const skipFields = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'tenantId', 'deletedAt'])
    let listFieldCount = 0

    for (const [fieldName, fieldDef] of Object.entries(model.fields || {})) {
      if (skipFields.has(fieldName)) continue

      const fd = fieldDef as any
      let viewType = fd.type
      const extras: any = {}

      // Convert model types to view types
      if (fd.type === 'uuid' && fd.reference?.table) {
        viewType = 'many2one'
        extras.relation = fd.reference.table
      }
      if (fd.type === 'enum') {
        extras.enum = fd.enum
        extras.widget = 'badge'
      }
      if (fd.type === 'money') extras.widget = 'monetary'
      if (fd.type === 'boolean') extras.widget = 'boolean'

      const label = fieldName
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, s => s.toUpperCase())
        .replace(/\bId$/, '')
        .trim()

      const viewField = { type: viewType, string: label, ...extras }

      // List view: first 6 non-text fields
      if (listFieldCount < 6 && fd.type !== 'text' && fd.type !== 'html') {
        listFields[fieldName] = { ...viewField }
        listFieldCount++
      }

      // Form view: all fields
      formFields[fieldName] = { ...viewField, ...(fd.required ? { required: true } : {}) }

      // Layout: first 2 go to header, rest to tab
      if (headerFields.length < 2) {
        headerFields.push(fieldName)
      } else {
        tabFields.push(fieldName)
      }
    }

    return {
      modelClassName: model.className,
      modelTableName: model.tableName,
      moduleCode: context.projectCode || 'custom',
      listView: {
        fields: listFields,
        orderBy: ['-createdAt'],
      },
      formView: {
        fields: formFields,
        layout: {
          ...(headerFields.length > 0 ? { header: [{ columns: 2, fields: headerFields }] } : {}),
          ...(tabFields.length > 0 ? { tabs: [{ name: 'Details', groups: [{ string: 'Information', columns: 2, fields: tabFields }] }] } : {}),
        },
      },
    }
  }

  private buildAutoMenuInput(context: AgentContext): Record<string, any> {
    const moduleCode = context.projectCode || 'custom'
    const moduleName = moduleCode
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (c: string) => c.toUpperCase())

    const iconPool = ['file-text', 'users', 'list', 'box', 'layers', 'tag', 'clipboard', 'folder']
    const children = context.models.map((model, i) => {
      const plural = model.className.replace(/([A-Z])/g, ' $1').trim() + 's'
      return {
        name: plural,
        code: `${moduleCode}_${model.tableName}`,
        model: model.className,
        view_id: `${model.className.toLowerCase()}.list`,
        view_type: 'list',
        icon: iconPool[i % iconPool.length],
        sequence: (i + 1) * 10,
      }
    })

    return {
      menus: [{
        name: moduleName,
        code: `${moduleCode}_root`,
        icon: 'layout-grid',
        sequence: 10,
        metadata: { defaultOpen: true },
        children,
      }],
    }
  }

  private async saveArtifactsToProject(
    projectCode: string,
    conversationId: string,
    artifacts: AgentResponse['artifacts']
  ): Promise<void> {
    let project = await BuilderProject.findOne({ code: projectCode }) as any
    if (!project) {
      project = await BuilderProject.create({
        name: projectCode.charAt(0).toUpperCase() + projectCode.slice(1),
        code: projectCode,
        status: 'generating',
        conversationId,
      })
    }

    for (const artifact of artifacts) {
      const existing = await BuilderArtifact.findOne({
        projectId: project.id,
        filePath: artifact.filePath,
      }) as any

      if (existing) {
        await BuilderArtifact.update(existing.id, {
          content: artifact.content,
          previousContent: existing.content,
          version: (existing.version || 1) + 1,
          isWritten: false,
        })
      } else {
        await BuilderArtifact.create({
          projectId: project.id,
          conversationId,
          artifactType: artifact.type,
          name: artifact.name,
          filePath: artifact.filePath,
          content: artifact.content,
          language: artifact.language,
          version: 1,
          isValid: true,
          isWritten: false,
        })
      }
    }
  }
}
