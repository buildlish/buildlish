import { logger, ModelRegistry } from '@buildlish/core'
import { LLMProviderRegistry, type AIMessage } from '@buildlish/module-ai'
import { WebAIGeneration } from '../models/WebAIGeneration.model'
import { WebNode } from '../models/WebNode.model'
import { WebSymbol } from '../models/WebSymbol.model'
import { WebStyleToken } from '../models/WebStyleToken.model'
import { WebDataSource } from '../models/WebDataSource.model'
import { WebPage } from '../models/WebPage.model'

// ── Public input/output shapes ──

export interface GenerateSectionInput {
  prompt: string
  pageId: string
  projectId?: string
  parentNodeId?: string | null
  /** LLM provider id (builder_providers or llm_providers row). */
  providerId?: string
  /** Optional model override. Defaults to the provider's default. */
  modelName?: string
  /** User who triggered the generation (for logging). */
  userId?: string
  /** When true, persist the generated nodes immediately. When false, return them only. */
  persist?: boolean
}

export interface GeneratedNodeInput {
  id?: string
  nodeType: 'element' | 'component' | 'slot' | 'text' | 'block' | 'collection' | 'code'
  tag?: string
  textContent?: string
  blockCode?: string
  name?: string
  parentLocalId?: string
  classes?: string[]
  styles?: Record<string, Record<string, Record<string, string | number>>>
  props?: Record<string, unknown>
  bindings?: Record<string, unknown>
  sortOrder?: number
  children?: GeneratedNodeInput[]
}

export interface GenerateSectionResult {
  generationId: string
  status: 'completed' | 'failed'
  rootLocalIds: string[]
  /** Persisted DB ids — present when `persist` was true. */
  persistedIds?: string[]
  /** The parsed node tree from the LLM. */
  nodes: GeneratedNodeInput[]
  error?: string
  tokens?: { prompt: number; completion: number; total: number }
}

// ── System prompts ──

const SECTION_SYSTEM_PROMPT = `You are an expert UI generator for the Buildlish web builder.

You output a JSON object that describes a tree of WebNodes. Each node has:
  - "nodeType": one of "element" | "component" | "slot" | "text" | "block" | "code"
  - "tag": (element nodes) an HTML tag like "section", "div", "h1", "p", "img", "button"
  - "textContent": (text nodes) the literal text
  - "blockCode": (block nodes) the WebBlock.code to render
  - "name": optional human-friendly label
  - "classes": optional array of Tailwind class strings
  - "styles": optional { breakpoint: { state: { cssProp: value } } } — breakpoints are "base"|"sm"|"md"|"lg"|"xl"|"2xl", states are "default"|"hover"|"focus"|"active"
  - "props": optional HTML attrs (href, src, alt, placeholder, type, …)
  - "bindings": optional { propName: { source: "model:<table>", record: "<expr>", field: "<field>" } }
  - "children": optional array of child WebNode objects (nested recursively)
  - "id": optional local id you assign — only needed if a sibling references it

PRINCIPLES:
- Use semantic HTML (section, article, header, footer, nav, h1-h6, p, button, …).
- Prefer Tailwind utility classes for styling — modern, accessible, mobile-first.
- When the user mentions data ("a list of products", "a cart"), bind to ERP models via "bindings".
- When the user asks for a Hero, Features, Pricing, etc. — first check if a matching WebBlock or WebSymbol exists in the context and use it; otherwise compose from primitives.
- Keep nesting shallow (≤6 levels). Use semantic landmarks.
- Output VALID JSON only — no markdown, no commentary.

OUTPUT FORMAT:
{
  "nodes": [ { ...root WebNode with nested children } ]
}
`

// ── Context builders ──

interface ProjectContext {
  symbols: { code: string; name: string; symbolType: string; category?: string; propsSchema?: unknown }[]
  blocks: { code: string; name: string; blockType: string }[]
  tokens: { code: string; tokenType: string; value: unknown }[]
  dataSources: { code: string; name: string; sourceType: string; modelName?: string }[]
  availableModels: { name: string; fieldCount: number }[]
}

async function buildProjectContext(projectId?: string): Promise<ProjectContext> {
  const where: Record<string, unknown> = projectId ? { projectId } : {}

  const [symbols, tokens, dataSources] = await Promise.all([
    WebSymbol.findAll({ where: { ...where, status: 'active' }, limit: 100 }).catch(() => []),
    WebStyleToken.findAll({ where: { ...where, status: 'active' }, limit: 200 }).catch(() => []),
    WebDataSource.findAll({ where: { ...where, status: 'active' }, limit: 50 }).catch(() => []),
  ])

  // WebBlock is global (no project scope by default)
  const WebBlock = ModelRegistry.getAllModels().get('web_blocks') as any
  const blocks = WebBlock
    ? await WebBlock.findAll({ where: { status: 'active' }, limit: 100 }).catch(() => [])
    : []

  const availableModels: { name: string; fieldCount: number }[] = []
  for (const [tableName, cls] of ModelRegistry.getAllModels()) {
    const schema = (cls as any).schema || {}
    availableModels.push({ name: tableName, fieldCount: Object.keys(schema).length })
  }

  return {
    symbols: (symbols as any[]).map((s) => ({
      code: s.code, name: s.name, symbolType: s.symbolType, category: s.category, propsSchema: s.propsSchema,
    })),
    blocks: (blocks as any[]).map((b) => ({ code: b.code, name: b.name, blockType: b.blockType })),
    tokens: (tokens as any[]).map((t) => ({ code: t.code, tokenType: t.tokenType, value: t.value })),
    dataSources: (dataSources as any[]).map((d) => ({
      code: d.code, name: d.name, sourceType: d.sourceType, modelName: d.modelName,
    })),
    availableModels,
  }
}

function buildUserMessage(prompt: string, ctx: ProjectContext, pagePath?: string): string {
  const lines: string[] = []
  lines.push(`User request: ${prompt}`)
  if (pagePath) lines.push(`\nTarget page path: ${pagePath}`)

  lines.push(`\n── Project context ──`)

  if (ctx.symbols.length) {
    lines.push(`Symbols (use with nodeType="component"):`)
    for (const s of ctx.symbols.slice(0, 50)) {
      lines.push(`  - ${s.code} (${s.symbolType}${s.category ? `, ${s.category}` : ''}): ${s.name}`)
    }
  }

  if (ctx.blocks.length) {
    lines.push(`\nBlocks (use with nodeType="block" and blockCode):`)
    for (const b of ctx.blocks.slice(0, 50)) {
      lines.push(`  - ${b.code} (${b.blockType}): ${b.name}`)
    }
  }

  if (ctx.tokens.length) {
    lines.push(`\nDesign tokens (reference via class names like text-[var(--tk-color-primary)]):`)
    const grouped: Record<string, string[]> = {}
    for (const t of ctx.tokens.slice(0, 100)) {
      grouped[t.tokenType] = grouped[t.tokenType] || []
      grouped[t.tokenType].push(t.code)
    }
    for (const [type, codes] of Object.entries(grouped)) {
      lines.push(`  ${type}: ${codes.join(', ')}`)
    }
  }

  if (ctx.dataSources.length) {
    lines.push(`\nData sources (reference in bindings as "datasource:<code>"):`)
    for (const d of ctx.dataSources.slice(0, 30)) {
      lines.push(`  - ${d.code} (${d.sourceType}${d.modelName ? `, model=${d.modelName}` : ''}): ${d.name}`)
    }
  }

  if (ctx.availableModels.length) {
    lines.push(`\nERP models (bind directly via "source": "model:<table>"):`)
    const top = ctx.availableModels.slice(0, 80).map((m) => m.name).join(', ')
    lines.push(`  ${top}`)
  }

  lines.push(`\nReturn ONLY the JSON object described above.`)
  return lines.join('\n')
}

// ── Parsing & persistence ──

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    // Common case: LLM wraps in ```json … ```. Strip fences.
    const m = text.match(/```(?:json)?\s*([\s\S]*?)```/)
    if (m) {
      try { return JSON.parse(m[1]) } catch { /* fall through */ }
    }
    // Last resort: find the first { … } balanced block.
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try { return JSON.parse(text.slice(start, end + 1)) } catch { /* nope */ }
    }
    return null
  }
}

function normalizeNodes(parsed: unknown): GeneratedNodeInput[] {
  if (!parsed || typeof parsed !== 'object') return []
  const obj = parsed as { nodes?: unknown }
  if (Array.isArray(obj.nodes)) return obj.nodes as GeneratedNodeInput[]
  if (Array.isArray(parsed)) return parsed as GeneratedNodeInput[]
  return [parsed as GeneratedNodeInput]
}

interface PersistContext {
  pageId: string
  parentDbId: string | null
  startOrder: number
}

async function persistTree(nodes: GeneratedNodeInput[], ctx: PersistContext): Promise<string[]> {
  const created: string[] = []
  let order = ctx.startOrder
  for (const n of nodes) {
    const row: any = await WebNode.create({
      nodeType: n.nodeType,
      tag: n.tag ?? null,
      textContent: n.textContent ?? null,
      blockCode: n.blockCode ?? null,
      name: n.name ?? null,
      classes: n.classes ?? null,
      styles: n.styles ?? null,
      props: n.props ?? null,
      bindings: n.bindings ?? null,
      parentId: ctx.parentDbId,
      pageId: ctx.pageId,
      sortOrder: n.sortOrder ?? order++,
    })
    created.push(row.id)
    if (n.children && n.children.length > 0) {
      const childIds = await persistTree(n.children, {
        pageId: ctx.pageId,
        parentDbId: row.id,
        startOrder: 0,
      })
      created.push(...childIds)
    }
  }
  return created
}

// ── Service ──

export class WebAIService {
  /**
   * Generate a node-tree section from a natural-language prompt.
   * Logs the entire interaction to WebAIGeneration.
   */
  static async generateSection(input: GenerateSectionInput): Promise<GenerateSectionResult> {
    const startedAt = Date.now()
    const ctx = await buildProjectContext(input.projectId)

    const page = await WebPage.findById(input.pageId).catch(() => null) as any
    const userMessage = buildUserMessage(input.prompt, ctx, page?.slug)

    // Open a pending log entry
    const log: any = await WebAIGeneration.create({
      kind: 'section',
      prompt: input.prompt,
      contextSummary: {
        symbolCount: ctx.symbols.length,
        blockCount: ctx.blocks.length,
        tokenCount: ctx.tokens.length,
        dataSourceCount: ctx.dataSources.length,
        modelCount: ctx.availableModels.length,
      },
      providerId: input.providerId ?? null,
      modelName: input.modelName ?? null,
      pageId: input.pageId,
      parentNodeId: input.parentNodeId ?? null,
      projectId: input.projectId ?? null,
      userId: input.userId ?? null,
      status: 'pending',
    })

    const messages: AIMessage[] = [
      { role: 'system', content: SECTION_SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ]

    let result: GenerateSectionResult
    try {
      const completion = await LLMProviderRegistry.complete(input.providerId, {
        messages,
        temperature: 0.4,
        maxTokens: 4096,
        attribution: input.userId ? { userId: input.userId } : undefined,
      })

      const parsed = tryParseJson(completion.content ?? '')
      const nodes = normalizeNodes(parsed)
      if (nodes.length === 0) {
        throw new Error('LLM output did not contain a valid node tree')
      }

      // Compute root local ids (synthetic — match the index)
      const rootLocalIds = nodes.map((_, i) => `root-${i}`)

      let persistedIds: string[] | undefined
      if (input.persist) {
        // Determine starting sort order — append after existing siblings
        const parentDbId = input.parentNodeId ?? null
        const siblings = parentDbId
          ? await WebNode.findAll({ where: { parentId: parentDbId }, orderBy: ['sortOrder DESC'], limit: 1 }).catch(() => [])
          : await WebNode.findAll({ where: { pageId: input.pageId, parentId: null }, orderBy: ['sortOrder DESC'], limit: 1 }).catch(() => [])
        const startOrder = ((siblings[0] as any)?.sortOrder ?? -1) + 1
        persistedIds = await persistTree(nodes, { pageId: input.pageId, parentDbId, startOrder })
      }

      const latencyMs = Date.now() - startedAt
      const tokens = {
        prompt: completion.tokensUsed?.input ?? 0,
        completion: completion.tokensUsed?.output ?? 0,
        total: completion.tokensUsed?.total ?? 0,
      }

      await WebAIGeneration.update(log.id, {
        status: 'completed',
        rawResponse: completion as unknown as Record<string, unknown>,
        output: { nodes, persistedIds },
        promptTokens: tokens.prompt,
        completionTokens: tokens.completion,
        totalTokens: tokens.total,
        latencyMs,
        modelName: input.modelName ?? null,
      }).catch(() => {})

      result = {
        generationId: log.id,
        status: 'completed',
        rootLocalIds,
        persistedIds,
        nodes,
        tokens,
      }
    } catch (err: any) {
      logger.error('WebAIService.generateSection failed', err)
      await WebAIGeneration.update(log.id, {
        status: 'failed',
        error: err?.message ?? String(err),
        latencyMs: Date.now() - startedAt,
      }).catch(() => {})
      result = {
        generationId: log.id,
        status: 'failed',
        rootLocalIds: [],
        nodes: [],
        error: err?.message ?? String(err),
      }
    }
    return result
  }

  /**
   * Mark a generation as accepted or rejected by the user — feeds the history panel.
   */
  static async markGeneration(id: string, accepted: boolean): Promise<void> {
    await WebAIGeneration.update(id, { status: accepted ? 'accepted' : 'rejected' }).catch(() => {})
  }
}
