import { MCPServer, ModelRegistry, WorkflowEngine } from '@buildlish/core'
import { MemoryStore } from './MemoryStore'
import { MemoryRetriever } from './MemoryRetriever'
import { MemoryGraph } from './MemoryGraph'
import { SuggestionService } from './SuggestionService'
import { AgentOrchestrator } from './AgentOrchestrator'
import { SecurityGate } from './SecurityGate'
import { SkillContextResolver } from './SkillContextResolver'
import { AiMemory } from '../models/AiMemory.model'
import { AiMemoryLink } from '../models/AiMemoryLink.model'
import { AiSuggestion } from '../models/AiSuggestion.model'

/**
 * AiMcpTools — register the ai-module's own MCP tools so agents can:
 *
 *   - save / search memories (memory_save, memory_search)
 *   - drive WorkflowEngine state transitions (workflow_transition,
 *     workflow_available)
 *
 * The auto-generated CRUD tools for `ai_memories` give the *raw*
 * write API, but skill authors and the harness itself should call
 * MemoryStore.write() through `memory_save` — it computes the
 * embedding, sets the encoder identifier, and enforces the canonical
 * shape (rather than letting the LLM hand-craft a row).
 *
 * The workflow tools wrap WorkflowEngine. The wrapper looks up the
 * target model + record, calls validate() + executePostTransition()
 * via the model class — same code-path that the form view's
 * "Transition" button uses, so guards and post-transition hooks fire.
 *
 * All four are approval-flagged because they mutate (memory writes
 * persist, transitions change record state). Agents that should write
 * memories without prompting can be granted via AiToolGrant.
 */
export function registerAiMcpTools(): void {
  // ── memory_save ──
  MCPServer.registerTool(
    {
      name: 'memory_save',
      description: 'Save a memory the agent / team will see in future runs. Use for explicit, durable facts — not for one-shot scratchpad notes (those belong in the agent\'s scratch context).',
      requiresApproval: true,
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The memory text. Prefer factual present-tense sentences.' },
          kind: { type: 'string', enum: ['fact', 'preference', 'event', 'insight', 'document'], default: 'fact' },
          subjectModel: { type: 'string', description: 'Table name the memory is about, e.g. "companies".' },
          subjectId: { type: 'string', description: 'Record uuid within subjectModel.' },
          scope: { type: 'string', enum: ['tenant', 'team', 'user', 'agent'], default: 'tenant' },
          teamId: { type: 'string' },
          userId: { type: 'string' },
          agentCode: { type: 'string' },
          confidence: { type: 'number', minimum: 0, maximum: 1, default: 0.7 },
          validUntil: { type: 'string', description: 'ISO timestamp after which the memory should be ignored.' },
        },
        required: ['text'],
      },
    },
    async (args) => {
      try {
        const row = await MemoryStore.write({
          kind: (args.kind as any) || 'fact',
          text: String(args.text),
          subjectModel: args.subjectModel ? String(args.subjectModel) : undefined,
          subjectId: args.subjectId ? String(args.subjectId) : undefined,
          scope: (args.scope as any) || 'tenant',
          teamId: args.teamId ? String(args.teamId) : undefined,
          userId: args.userId ? String(args.userId) : undefined,
          agentCode: args.agentCode ? String(args.agentCode) : undefined,
          confidence: typeof args.confidence === 'number' ? args.confidence : 0.7,
          validUntil: args.validUntil ? new Date(String(args.validUntil)) : undefined,
          source: 'mcp_tool:memory_save',
        })
        return { content: [{ type: 'text', text: JSON.stringify({ id: row?.id, kind: row?.kind }, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `memory_save failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── memory_search ──
  MCPServer.registerTool(
    {
      name: 'memory_search',
      description: 'Search the memory store. Use to recall what the system knows about a record or topic before acting on it.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free-text query (semantic when an embedder is configured, lexical otherwise).' },
          subjectModel: { type: 'string' },
          subjectId: { type: 'string' },
          kinds: { type: 'array', items: { type: 'string' } },
          agentCode: { type: 'string' },
          limit: { type: 'integer', default: 10 },
        },
      },
    },
    async (args) => {
      const { rendered, rows } = await MemoryRetriever.retrieve(
        { agentCode: args.agentCode ? String(args.agentCode) : undefined },
        {
          query: args.query ? String(args.query) : undefined,
          agentCode: args.agentCode ? String(args.agentCode) : undefined,
          subjects: args.subjectModel && args.subjectId
            ? [{ model: String(args.subjectModel), id: String(args.subjectId) }]
            : undefined,
          topicalLimit: typeof args.limit === 'number' ? args.limit : 10,
        },
      )
      return { content: [{ type: 'text', text: rendered || `(no memories matched)\n\n${JSON.stringify(rows, null, 2)}` }] }
    },
  )

  // ── core_memory_append ──
  // Letta-style self-managed memory. Each agent has at most one
  // `kind=core` AiMemory row; the harness prepends its text to every
  // system prompt. The agent edits it via these two tools — append
  // for incremental facts, replace for full rewrites.
  MCPServer.registerTool(
    {
      name: 'core_memory_append',
      description: 'Append a fact to your own core memory (always prepended to your system prompt). Use sparingly — keep core small (a few hundred chars).',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          agentCode: { type: 'string', description: 'Your agent code.' },
          text: { type: 'string', description: 'Text to append. Will be joined to existing core with a newline.' },
        },
        required: ['agentCode', 'text'],
      },
    },
    async (args) => {
      try {
        const agentCode = String(args.agentCode)
        const newLine = String(args.text).trim()
        if (!newLine) return { content: [{ type: 'text', text: 'empty text — nothing appended' }] }
        const existing: any[] = await AiMemory.findAll({
          where: { kind: 'core', agentCode, scope: 'agent' },
          limit: 1,
        } as any).catch(() => [])
        const row: any = Array.isArray(existing) && existing.length > 0 ? existing[0] : null
        if (row) {
          const next = (row.text ? row.text + '\n' : '') + newLine
          await AiMemory.update(row.id, { text: next } as any)
          return { content: [{ type: 'text', text: JSON.stringify({ id: row.id, length: next.length }) }] }
        } else {
          const created: any = await MemoryStore.write({
            kind: 'core', text: newLine, scope: 'agent', agentCode,
            confidence: 1.0, source: 'mcp_tool:core_memory_append',
          })
          return { content: [{ type: 'text', text: JSON.stringify({ id: created?.id, length: newLine.length }) }] }
        }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `core_memory_append failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── core_memory_replace ──
  MCPServer.registerTool(
    {
      name: 'core_memory_replace',
      description: 'Replace your entire core memory. Use after consolidating multiple facts into a cleaner statement, or to remove outdated information.',
      requiresApproval: true,
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          agentCode: { type: 'string' },
          text: { type: 'string', description: 'New full text of the core memory.' },
        },
        required: ['agentCode', 'text'],
      },
    },
    async (args) => {
      try {
        const agentCode = String(args.agentCode)
        const text = String(args.text)
        const existing: any[] = await AiMemory.findAll({
          where: { kind: 'core', agentCode, scope: 'agent' },
          limit: 1,
        } as any).catch(() => [])
        const row: any = Array.isArray(existing) && existing.length > 0 ? existing[0] : null
        if (row) {
          await AiMemory.update(row.id, { text } as any)
          return { content: [{ type: 'text', text: JSON.stringify({ id: row.id, length: text.length }) }] }
        } else {
          const created: any = await MemoryStore.write({
            kind: 'core', text, scope: 'agent', agentCode,
            confidence: 1.0, source: 'mcp_tool:core_memory_replace',
          })
          return { content: [{ type: 'text', text: JSON.stringify({ id: created?.id, length: text.length }) }] }
        }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `core_memory_replace failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── model_context ──
  // Layered "what is this for" introspection: walks model.ai →
  // per-field ai.fields[name] → module AGENTS.md → module services
  // and returns one envelope. Use this when the agent encounters an
  // unfamiliar model OR when composing a prompt that operates on
  // records of a specific kind.
  MCPServer.registerTool(
    {
      name: 'model_context',
      description: 'Return rich context for a model: domain prompt, model-level metadata, per-field semantics, and module-level capabilities (workflows, integrations). Call this BEFORE writing to a model you have not seen, especially when fields with `danger` or `triggers` exist.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          model: { type: 'string', description: 'Table name (e.g. crm_leads, hr_employees).' },
          format: { type: 'string', enum: ['json', 'markdown'], default: 'json' },
          maxFields: { type: 'integer', default: 30 },
        },
        required: ['model'],
      },
    },
    async (args) => {
      try {
        const ctx = SkillContextResolver.forModel(String(args.model))
        if (args.format === 'markdown') {
          const md = SkillContextResolver.renderForPrompt(ctx, { maxFields: Number(args.maxFields) || 30 })
          return { content: [{ type: 'text', text: md || `No context registered for "${args.model}".` }] }
        }
        return { content: [{ type: 'text', text: JSON.stringify(ctx, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `model_context failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── field_context ──
  MCPServer.registerTool(
    {
      name: 'field_context',
      description: 'Return the semantic context for a single field on a model: description, examples, ownerRole, danger level, downstream triggers. Use when uncertain about a column you are about to write.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          model: { type: 'string' },
          field: { type: 'string' },
        },
        required: ['model', 'field'],
      },
    },
    async (args) => {
      try {
        const ctx = SkillContextResolver.forField(String(args.model), String(args.field))
        if (!ctx) {
          return { content: [{ type: 'text', text: `No context for ${args.model}.${args.field} (hidden, unknown, or no metadata).` }] }
        }
        return { content: [{ type: 'text', text: JSON.stringify(ctx, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `field_context failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── service_context ──
  MCPServer.registerTool(
    {
      name: 'service_context',
      description: 'List the non-CRUD capabilities a module exposes (workflows, integrations, scheduled jobs, reports). Use to discover "what else can this module do for me besides CRUD?" before falling back to ad-hoc tool calls.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          module: { type: 'string', description: 'Module code (e.g. crm, accounting, hrms).' },
        },
        required: ['module'],
      },
    },
    async (args) => {
      try {
        const services = SkillContextResolver.servicesForModule(String(args.module))
        return { content: [{ type: 'text', text: JSON.stringify(services, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `service_context failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── spawn_subagent ──
  // Claude-Code-style fan-out: a parent agent spawns N child agents
  // in parallel, each with its own context window + audit row +
  // memory retrieval. Children link to the parent via
  // `ai_runs.parent_run_id` so the UI can draw the call tree and
  // analytics can group multi-agent flows.
  //
  // Hard caps inside the orchestrator (depth ≤ 4, fan-out ≤ 20)
  // prevent runaway trees regardless of what the LLM tries.
  MCPServer.registerTool(
    {
      name: 'spawn_subagent',
      description: 'Run one or more sub-agents in parallel as children of the current run. Use when a task decomposes naturally — one sub-agent per record, per question, per file. Each child has its own context window, audit row, and memory retrieval. Results return when all finish.',
      requiresApproval: false,
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          parentRunId: { type: 'string', description: 'AiRun id of the calling run. Required so children link back as parent_run_id.' },
          children: {
            type: 'array',
            description: 'Up to 20 child specs. Each must include agentCode + input.',
            items: {
              type: 'object',
              properties: {
                agentCode: { type: 'string' },
                input: { type: 'object' },
                runAsUserId: { type: 'string' },
                role: { type: 'string', default: 'subagent' },
              },
              required: ['agentCode'],
            },
            maxItems: 20,
          },
          depth: { type: 'integer', default: 1, description: 'Current orchestration depth. Hard cap is 4.' },
        },
        required: ['parentRunId', 'children'],
      },
    },
    async (args) => {
      try {
        const userId = (args as any)._buildlishUserId
        // The orchestrator needs a resolved identity. When the caller
        // is itself a tool-call inside a harness run, `_buildlishUserId`
        // is the trust anchor; without it we fall back to system
        // (read-only). SecurityGate enforces tool filtering down-tree.
        const claim: any = userId
          ? { kind: 'jwt', jwtPayload: { userId } }
          : { kind: 'system' }
        const identity = SecurityGate.resolveIdentity(claim, 'orchestrator')

        const result = await AgentOrchestrator.fanOut(identity, {
          parentRunId: args.parentRunId ? String(args.parentRunId) : undefined,
          depth: Number((args as any).depth) || 1,
          children: Array.isArray(args.children) ? args.children.map((c: any) => ({
            agentCode: String(c.agentCode),
            input: c.input || undefined,
            runAsUserId: c.runAsUserId ? String(c.runAsUserId) : undefined,
            role: c.role ? String(c.role) : undefined,
          })) : [],
        })
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `spawn_subagent failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── agent_route ──
  MCPServer.registerTool(
    {
      name: 'agent_route',
      description: 'Pick the best agent from the active catalog for a given task description. Use to decide which specialist to hand off to. Returns { agentCode, reason, confidence }.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'What the user wants done — plain language.' },
          preferredAgentCode: { type: 'string', description: 'Caller hint; honored if the agent exists + is active.' },
        },
        required: ['description'],
      },
    },
    async (args) => {
      try {
        const result = await AgentOrchestrator.route({
          description: String(args.description),
          preferredAgentCode: args.preferredAgentCode ? String(args.preferredAgentCode) : undefined,
        })
        return { content: [{ type: 'text', text: JSON.stringify(result) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `agent_route failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── suggestion_create ──
  // Rima-style decision-trace loop, generic across every model.
  // The agent (or a skill, or a workflow) creates a suggestion
  // anchored to (subjectModel, subjectId). A human verdict later
  // applies the proposal and writes a preference memory so the next
  // run on a similar record sees what the team chose.
  MCPServer.registerTool(
    {
      name: 'suggestion_create',
      description: 'Propose a change on a record (any model) for human verdict. Use this instead of mutating directly when uncertainty matters. The verdict feeds back as a preference memory the next run will see.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          subjectModel: { type: 'string', description: 'Any registered table name.' },
          subjectId: { type: 'string', description: 'Record uuid.' },
          kind: { type: 'string', enum: ['categorize', 'set_fields', 'extract', 'summarize', 'suggest_action', 'route', 'classify', 'link', 'other'] },
          proposal: { type: 'object', description: 'The suggested change. Shape depends on kind: set_fields uses model field names; categorize uses { category: "..." }; etc.' },
          summary: { type: 'string', description: 'One-line explanation shown in the queue.' },
          explanation: { type: 'string', description: 'Why you proposed this. Shown to the human.' },
          confidence: { type: 'number', minimum: 0, maximum: 1, default: 0.5 },
          autoApplyAbove: { type: 'number', minimum: 0, maximum: 1, description: 'When set + confidence ≥ this, the proposal is applied automatically and still feeds a preference memory.' },
        },
        required: ['subjectModel', 'subjectId', 'kind', 'proposal'],
      },
    },
    async (args) => {
      try {
        const row = await SuggestionService.suggest({
          subjectModel: String(args.subjectModel),
          subjectId: String(args.subjectId),
          kind: args.kind as any,
          proposal: args.proposal || {},
          summary: args.summary ? String(args.summary) : undefined,
          explanation: args.explanation ? String(args.explanation) : undefined,
          confidence: typeof args.confidence === 'number' ? args.confidence : 0.5,
          autoApplyAbove: typeof args.autoApplyAbove === 'number' ? args.autoApplyAbove : undefined,
        })
        return { content: [{ type: 'text', text: JSON.stringify({ id: row?.id, status: row?.status }) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `suggestion_create failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── suggestion_list ──
  MCPServer.registerTool(
    {
      name: 'suggestion_list',
      description: 'List AI suggestions, optionally filtered by subject (model/record), status, or agent. Use to populate a review queue or to see what was proposed about a specific record.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          subjectModel: { type: 'string' },
          subjectId: { type: 'string' },
          status: { type: 'string', enum: ['pending', 'accepted', 'modified', 'rejected', 'expired', 'auto_applied'] },
          agentCode: { type: 'string' },
          limit: { type: 'integer', default: 50, maximum: 200 },
        },
      },
    },
    async (args) => {
      const where: Record<string, any> = {}
      if (args.subjectModel) where.subjectModel = String(args.subjectModel)
      if (args.subjectId) where.subjectId = String(args.subjectId)
      if (args.status) where.status = String(args.status)
      if (args.agentCode) where.agentCode = String(args.agentCode)
      try {
        const rows: any[] = await AiSuggestion.findAll({
          where,
          limit: typeof args.limit === 'number' ? args.limit : 50,
        } as any)
        return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, rows }, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `suggestion_list failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── suggestion_verdict ──
  MCPServer.registerTool(
    {
      name: 'suggestion_verdict',
      description: 'Land a verdict on a suggestion: accepted, modified (with the corrected proposal), or rejected. The verdict applies the proposal where appropriate AND writes a preference memory the next agent run will see.',
      requiresApproval: true,
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          suggestionId: { type: 'string' },
          verdict: { type: 'string', enum: ['accepted', 'modified', 'rejected'] },
          modifiedProposal: { type: 'object', description: 'Required when verdict=modified — the user-edited version. The delta from the original is the strongest training signal.' },
          note: { type: 'string', description: 'Optional reason — captured as training-signal text.' },
          userId: { type: 'string', description: 'Reviewer user id; falls back to system actor.' },
        },
        required: ['suggestionId', 'verdict'],
      },
    },
    async (args) => {
      try {
        const result = await SuggestionService.verdict({
          suggestionId: String(args.suggestionId),
          verdict: args.verdict as any,
          userId: args.userId ? String(args.userId) : undefined,
          note: args.note ? String(args.note) : undefined,
          modifiedProposal: args.modifiedProposal as any,
        })
        return result.ok
          ? { content: [{ type: 'text', text: JSON.stringify({ ok: true, learnedMemoryId: result.memoryId }) }] }
          : { content: [{ type: 'text', text: `suggestion_verdict denied: ${result.reason}` }], isError: true }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `suggestion_verdict failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── memory_graph ──
  MCPServer.registerTool(
    {
      name: 'memory_graph',
      description: 'Return the sub-graph of memories, records, tags, and agents around a focal node (BFS, default 1 hop). Use to understand what the system knows about a record or topic at a glance.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          focalKind: { type: 'string', enum: ['memory', 'record', 'tag', 'agent'], description: 'Type of the focal node.' },
          focalRef: { type: 'string', description: 'Reference: memory uuid, "table/id" for record, tag name, or agent code.' },
          hops: { type: 'integer', default: 1, minimum: 1, maximum: 3 },
          relations: { type: 'array', items: { type: 'string' }, description: 'Optional whitelist of edge relations to follow.' },
          maxNodes: { type: 'integer', default: 100, maximum: 500 },
        },
        required: ['focalKind', 'focalRef'],
      },
    },
    async (args) => {
      const focal = MemoryGraph.keyFor(args.focalKind as any, String(args.focalRef))
      const graph = await MemoryGraph.around(focal, Number(args.hops) || 1, {
        relations: Array.isArray(args.relations) ? args.relations : undefined,
        maxNodes: Number(args.maxNodes) || 100,
      })
      return { content: [{ type: 'text', text: JSON.stringify(graph, null, 2) }] }
    },
  )

  // ── memory_link ──
  MCPServer.registerTool(
    {
      name: 'memory_link',
      description: 'Create an explicit link from a memory to another node. Use when the agent wants to deliberately connect two facts (e.g. "this insight derives from that document").',
      requiresApproval: true,
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          fromMemoryId: { type: 'string' },
          toKind: { type: 'string', enum: ['memory', 'record', 'tag', 'agent'] },
          toRef: { type: 'string', description: 'memory uuid, "table:id" composite for record, tag name, or agent code.' },
          relation: { type: 'string', enum: ['mentions', 'derived_from', 'supersedes', 'tagged', 'subject_of', 'related'], default: 'related' },
          weight: { type: 'number', default: 1.0 },
        },
        required: ['fromMemoryId', 'toKind', 'toRef'],
      },
    },
    async (args) => {
      try {
        const row: any = await AiMemoryLink.create({
          fromMemoryId: String(args.fromMemoryId),
          toKind: String(args.toKind),
          toRef: String(args.toRef),
          relation: String(args.relation || 'related'),
          weight: typeof args.weight === 'number' ? args.weight : 1.0,
          source: 'agent',
        } as any)
        return { content: [{ type: 'text', text: JSON.stringify({ id: row?.id }, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `memory_link failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── workflow_available ──
  MCPServer.registerTool(
    {
      name: 'workflow_available',
      description: 'List the workflow transitions available from a record\'s current state. Read-only.',
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          model: { type: 'string', description: 'Table name of the record.' },
          id: { type: 'string', description: 'Record uuid.' },
        },
        required: ['model', 'id'],
      },
    },
    async (args) => {
      try {
        const Model: any = ModelRegistry.get(String(args.model))
        if (!Model) return { content: [{ type: 'text', text: `Unknown model: ${args.model}` }], isError: true }
        const workflow = (Model as any).options?.workflow
        if (!workflow) return { content: [{ type: 'text', text: `Model "${args.model}" has no workflow` }], isError: true }
        const record = await Model.findById(String(args.id))
        if (!record) return { content: [{ type: 'text', text: `Record not found: ${args.id}` }], isError: true }
        const current = record[workflow.field]
        const transitions = WorkflowEngine.getAvailableTransitions(workflow, current, [])
        return { content: [{ type: 'text', text: JSON.stringify({ currentState: current, transitions }, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `workflow_available failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── workflow_transition ──
  MCPServer.registerTool(
    {
      name: 'workflow_transition',
      description: 'Transition a record from its current state to `newState`. Runs the model\'s guard + onTransition hooks via WorkflowEngine.',
      requiresApproval: true,
      module: 'ai',
      inputSchema: {
        type: 'object',
        properties: {
          model: { type: 'string' },
          id: { type: 'string' },
          newState: { type: 'string', description: 'Target state. Must be reachable from the record\'s current state.' },
        },
        required: ['model', 'id', 'newState'],
      },
    },
    async (args) => {
      try {
        const Model: any = ModelRegistry.get(String(args.model))
        if (!Model) return { content: [{ type: 'text', text: `Unknown model: ${args.model}` }], isError: true }
        const workflow = (Model as any).options?.workflow
        if (!workflow) return { content: [{ type: 'text', text: `Model "${args.model}" has no workflow` }], isError: true }
        const record = await Model.findById(String(args.id))
        if (!record) return { content: [{ type: 'text', text: `Record not found: ${args.id}` }], isError: true }
        const currentState = record[workflow.field]
        const transition = await WorkflowEngine.validate(Model, workflow, currentState, String(args.newState), record)
        await Model.update(String(args.id), { [workflow.field]: String(args.newState) })
        const updated = await Model.findById(String(args.id))
        await WorkflowEngine.executePostTransition(Model, workflow, transition, updated)
        return { content: [{ type: 'text', text: JSON.stringify({ from: currentState, to: args.newState, record: updated }, null, 2) }] }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `workflow_transition failed: ${e?.message || e}` }], isError: true }
      }
    },
  )
}
