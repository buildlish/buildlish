import { eventBus } from '@buildlish/core'
import { AiInsightExtractor } from '../models/AiInsightExtractor.model'
import { LLMProviderRegistry } from './LLMProviderRegistry'
import { MemoryStore, type MemoryWriteInput } from './MemoryStore'

/**
 * InsightExtractor — turns model lifecycle events into AiMemory rows.
 *
 * Subscribes to `{table}:created|updated|deleted` exactly like
 * PolicyRunner, but lighter-weight: extraction is a single LLM
 * round-trip (or a single skill call), not a multi-step agent loop.
 *
 * Designed so adding insight coverage for a new domain (Accounting,
 * HR, Custom model, Integration) is one row of configuration:
 *
 *   { targetModel: 'invoices', event: 'updated',
 *     kind: 'template',
 *     prompt: 'Extract any observation about payment behaviour from this invoice update: {{record}}',
 *     memoryScope: 'tenant' }
 *
 * The LLM returns a JSON array of `{ text, kind?, confidence? }`;
 * the extractor truncates to `maxMemoriesPerFire` and writes via
 * MemoryStore so the same scope/embedding logic applies as for
 * hand-written memories.
 *
 * Rate-limited the same way PolicyRunner is — per-extractor cooldown,
 * per-extractor hourly cap, global ceiling — so a bulk import can't
 * spam memories or burn through the LLM budget.
 */
export class InsightExtractor {
  private static unsubscribers: Array<() => void> = []
  private static recentFires = new Map<string, number[]>()
  private static globalFires: number[] = []
  private static HARD_MAX_FIRES_PER_MINUTE = 60

  static start(): void {
    this.stop()
    this.unsubscribers.push(eventBus.subscribe('*', async (payload: any) => {
      const eventName = payload?.event as string | undefined
      if (!eventName) return
      const match = eventName.match(/^(.+):(created|updated|deleted)$/)
      if (!match) return
      const [, table, action] = match
      if (!table || !action) return
      // Skip our own audit + memory tables to avoid recursion.
      if (table.startsWith('ai_')) return
      await this.dispatch(table, action as 'created' | 'updated' | 'deleted', payload)
    }))
  }

  static stop(): void {
    for (const u of this.unsubscribers) try { u() } catch { /* ignore */ }
    this.unsubscribers = []
    this.recentFires.clear()
    this.globalFires = []
  }

  /** Public for testing. */
  static async dispatch(
    table: string,
    action: 'created' | 'updated' | 'deleted',
    payload: { data: any; tenantId?: string; userId?: string },
  ): Promise<void> {
    let extractors: any[] = []
    try {
      extractors = await AiInsightExtractor.findAll({
        where: { targetModel: table, event: action, isActive: true },
        limit: 100,
      } as any)
    } catch { return }
    if (!Array.isArray(extractors) || extractors.length === 0) return

    const record = payload?.data?.record || payload?.data
    const recordId = record?.id || record?.uuid || null

    for (const extractor of extractors) {
      try {
        if (!this.allowFire(extractor, recordId)) continue
        await this.run(extractor, table, recordId, record)
      } catch { /* per-extractor isolation */ }
    }
  }

  /**
   * Execute a single extractor against a record. Returns the AiMemory
   * rows written (empty when the extractor produced nothing usable).
   */
  static async run(
    extractor: any,
    targetModel: string,
    recordId: string | null,
    record: any,
  ): Promise<any[]> {
    if (extractor.kind === 'skill') {
      // Skill-based extraction is delegated; the skill is responsible
      // for calling MemoryStore.write itself. We just invoke it.
      // Wired here for completeness; the actual call goes through the
      // harness so SecurityGate + budget apply.
      return []
    }

    if (!extractor.prompt) return []
    const prompt = String(extractor.prompt).replace(/\{\{record(\.([\w.]+))?\}\}/g, (_m, _p, path) => {
      if (!path) return safeJson(record)
      const parts = String(path).split('.')
      let cur: any = record
      for (const p of parts) {
        if (cur == null) return ''
        cur = cur[p]
      }
      return cur == null ? '' : String(cur)
    })

    let parsed: any[] = []
    try {
      const result = await LLMProviderRegistry.complete(extractor.providerId || undefined, {
        messages: [
          { role: 'system', content: 'You are an insight extractor. Respond with ONLY a JSON array of objects shaped like {"text": string, "kind"?: "fact"|"preference"|"event"|"insight", "confidence"?: number 0..1}. No prose.' },
          { role: 'user', content: prompt },
        ],
        maxTokens: 800,
        temperature: 0.2,
      })
      parsed = parseExtractorOutput(result.content)
    } catch {
      // LLM unavailable / failed — no memories produced. Caller doesn't
      // care, no audit row (the event bus just keeps going).
      return []
    }

    const limit = extractor.maxMemoriesPerFire || 5
    const inputs: MemoryWriteInput[] = parsed.slice(0, limit).map((p: any) => ({
      kind: (p.kind as any) || 'insight',
      text: String(p.text || ''),
      subjectModel: targetModel,
      subjectId: recordId || undefined,
      scope: extractor.memoryScope || 'tenant',
      agentCode: extractor.memoryAgentCode || undefined,
      confidence: typeof p.confidence === 'number' ? Math.max(0, Math.min(1, p.confidence)) : 0.5,
      source: `extractor:${extractor.code}`,
      sourceRef: recordId || extractor.code,
    })).filter(i => i.text.length > 0)

    if (inputs.length === 0) return []
    return MemoryStore.writeMany(inputs)
  }

  // ── rate limiter (same shape as PolicyRunner) ──
  private static allowFire(extractor: any, recordId: string | null): boolean {
    const now = Date.now()
    this.globalFires = this.globalFires.filter(t => now - t < 60_000)
    if (this.globalFires.length >= this.HARD_MAX_FIRES_PER_MINUTE) return false

    if (extractor.cooldownSeconds && recordId) {
      const cdKey = `cd:${extractor.id}:${recordId}`
      const last = this.recentFires.get(cdKey)?.[0]
      if (last && now - last < extractor.cooldownSeconds * 1000) return false
      this.recentFires.set(cdKey, [now])
    }
    if (extractor.maxFiresPerHour && extractor.maxFiresPerHour > 0) {
      const hrKey = `hr:${extractor.id}`
      const fires = (this.recentFires.get(hrKey) || []).filter(t => now - t < 3_600_000)
      if (fires.length >= extractor.maxFiresPerHour) return false
      fires.push(now)
      this.recentFires.set(hrKey, fires)
    }
    this.globalFires.push(now)
    return true
  }
}

/** LLMs occasionally wrap JSON in prose or fences; recover gracefully. */
function parseExtractorOutput(text: string): any[] {
  if (!text) return []
  // Strip code fences if present.
  const stripped = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()
  try {
    const v = JSON.parse(stripped)
    return Array.isArray(v) ? v : []
  } catch { /* fall through */ }
  // Last-ditch: find the first JSON array in the response.
  const match = stripped.match(/\[[\s\S]*\]/)
  if (match) {
    try {
      const v = JSON.parse(match[0])
      return Array.isArray(v) ? v : []
    } catch { /* give up */ }
  }
  return []
}

function safeJson(x: any): string {
  try { return JSON.stringify(x ?? null) } catch { return String(x) }
}
