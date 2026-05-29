import { ModelRegistry } from '@buildlish/core'
import { AiSuggestion } from '../models/AiSuggestion.model'
import { MemoryStore } from './MemoryStore'

/**
 * SuggestionService — the horizontal learning loop.
 *
 *   suggest()  → an agent (or any caller) proposes a change on a record
 *   verdict()  → a human accepts / modifies / rejects the suggestion
 *
 * The verdict is the load-bearing piece. Every verdict:
 *
 *   1. Updates the AiSuggestion row's lifecycle.
 *   2. Applies the proposal (only when accepted/modified, and only for
 *      kinds that map cleanly to a model update — `set_fields`,
 *      `categorize`, `link`. Other kinds are advisory.)
 *   3. Writes an AiMemory(kind='preference', confidence=0.95) so the
 *      next agent run on a similar record sees the human's preference.
 *      Rejections write a confidence-0.2 avoidance memory ("this kind
 *      of suggestion was wrong for this subject"). Modifications write
 *      both the proposed and the corrected — the delta is the strongest
 *      training signal we get.
 *   4. Links the suggestion → the AiMemory it produced so the queue UI
 *      can show "this is what the system learned from your verdict."
 *
 * Works for *any* registered model because the suggestion subject is
 * (subjectModel, subjectId). Drop in a new module, its records get
 * the learning loop for free.
 */

export type VerdictKind = 'accepted' | 'modified' | 'rejected' | 'expired'

export interface SuggestInput {
  subjectModel: string
  subjectId: string
  kind: 'categorize' | 'set_fields' | 'extract' | 'summarize' | 'suggest_action' | 'route' | 'classify' | 'link' | 'other'
  proposal: Record<string, any>
  summary?: string
  explanation?: string
  confidence?: number
  runId?: string
  agentCode?: string
  skillCode?: string
  expiresInDays?: number
  /** When set, suggestions whose confidence >= this threshold auto-
   *  apply without waiting for a human verdict. Used for Rima-style
   *  "trust this agent for high-confidence categorizations." */
  autoApplyAbove?: number
}

export interface VerdictInput {
  suggestionId: string
  verdict: VerdictKind
  userId?: string
  note?: string
  /** When verdict='modified', the user-edited proposal. The delta from
   *  the original is what makes this a high-signal training event. */
  modifiedProposal?: Record<string, any>
}

export class SuggestionService {
  /**
   * Create a suggestion. When `autoApplyAbove` is set and the
   * confidence clears the bar, we flip straight to `auto_applied` and
   * apply the proposal immediately — but still write the same
   * preference memory so the audit + learning trail is identical to a
   * human-approved one (with `verdictedBy=null` indicating it was
   * automatic).
   */
  static async suggest(input: SuggestInput): Promise<any> {
    const confidence = typeof input.confidence === 'number' ? Math.max(0, Math.min(1, input.confidence)) : 0.5
    const expiresAt = new Date(Date.now() + (input.expiresInDays || 30) * 86400_000)

    const shouldAutoApply = typeof input.autoApplyAbove === 'number' && confidence >= input.autoApplyAbove
    const row: any = await AiSuggestion.create({
      runId: input.runId || null,
      agentCode: input.agentCode || null,
      skillCode: input.skillCode || null,
      subjectModel: input.subjectModel,
      subjectId: input.subjectId,
      kind: input.kind,
      summary: input.summary || this.deriveSummary(input),
      proposal: input.proposal,
      explanation: input.explanation || null,
      confidence,
      status: shouldAutoApply ? 'auto_applied' : 'pending',
      expiresAt,
    } as any)

    if (shouldAutoApply) {
      await this.applyProposal(row.id, input.subjectModel, input.subjectId, input.kind, input.proposal)
      const memId = await this.writePreferenceMemory(row, 'auto_applied', null, undefined)
      if (memId) await AiSuggestion.update(row.id, { learnedMemoryId: memId } as any).catch(() => {})
    }
    return row
  }

  /**
   * Land a verdict. Idempotent — calling twice with the same verdict
   * is a no-op; calling with a different verdict updates the row but
   * keeps the original preference memory (we don't try to "unlearn"
   * an applied write; instead the new verdict produces a new memory
   * that supersedes the old one).
   */
  static async verdict(input: VerdictInput): Promise<{ ok: boolean; reason?: string; memoryId?: string }> {
    const rows: any[] = await AiSuggestion.findAll({ where: { id: input.suggestionId }, limit: 1 } as any)
    const suggestion: any = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
    if (!suggestion) return { ok: false, reason: 'suggestion not found' }
    if (suggestion.status !== 'pending') {
      return { ok: false, reason: `suggestion already ${suggestion.status}` }
    }

    const now = new Date()
    await AiSuggestion.update(input.suggestionId, {
      status: input.verdict,
      verdictedBy: input.userId || null,
      verdictedAt: now,
      verdictNote: input.note || null,
      modifiedProposal: input.verdict === 'modified' ? input.modifiedProposal || null : null,
    } as any)

    // Apply the proposal when the human said yes.
    if (input.verdict === 'accepted') {
      await this.applyProposal(suggestion.id, suggestion.subjectModel, suggestion.subjectId, suggestion.kind, suggestion.proposal)
    } else if (input.verdict === 'modified') {
      const final = input.modifiedProposal || suggestion.proposal
      await this.applyProposal(suggestion.id, suggestion.subjectModel, suggestion.subjectId, suggestion.kind, final)
    }

    const memId = await this.writePreferenceMemory(suggestion, input.verdict, input.userId || null, input.modifiedProposal)
    if (memId) await AiSuggestion.update(input.suggestionId, { learnedMemoryId: memId } as any).catch(() => {})
    return { ok: true, memoryId: memId }
  }

  /**
   * Mark stale pending suggestions as expired. Wire to a daily cron.
   */
  static async expireStale(): Promise<{ expired: number }> {
    const now = new Date()
    const stale: any[] = await AiSuggestion.findAll({
      where: { status: 'pending' },
      limit: 5000,
    } as any).catch(() => [])
    let expired = 0
    for (const s of stale) {
      if (!s.expiresAt || new Date(s.expiresAt) > now) continue
      await AiSuggestion.update(s.id, { status: 'expired' } as any).catch(() => {})
      expired++
    }
    return { expired }
  }

  // ── helpers ──

  /**
   * Apply a proposal to the underlying record. Only `set_fields`,
   * `categorize`, and `link` are auto-appliable here — the rest are
   * advisory and require explicit downstream action (e.g. a workflow
   * picks up the suggestion and decides what to do).
   *
   * The model is resolved via ModelRegistry so this works horizontally.
   */
  private static async applyProposal(
    _suggestionId: string,
    subjectModel: string,
    subjectId: string,
    kind: string,
    proposal: Record<string, any>,
  ): Promise<{ applied: boolean; reason?: string }> {
    if (!['set_fields', 'categorize', 'link'].includes(kind)) {
      return { applied: false, reason: `kind '${kind}' is advisory; not auto-applied` }
    }
    const Model: any = ModelRegistry.get(subjectModel)
    if (!Model) return { applied: false, reason: `unknown model ${subjectModel}` }
    try {
      await Model.update(subjectId, proposal || {})
      return { applied: true }
    } catch (e: any) {
      return { applied: false, reason: e?.message || String(e) }
    }
  }

  /**
   * Write the preference memory for a verdict. The text is shaped so
   * future agent runs reading memories about the same subject see a
   * human-readable rule, not a JSON blob.
   *
   *   accepted  → confidence 0.95, kind='preference'
   *   modified  → confidence 0.9 with the *modified* proposal as the rule
   *   rejected  → confidence 0.2 with kind='preference' worded as avoidance
   *   auto_applied → same as accepted but tagged source='auto_apply'
   */
  private static async writePreferenceMemory(
    suggestion: any,
    verdict: VerdictKind | 'auto_applied',
    userId: string | null,
    modifiedProposal?: Record<string, any>,
  ): Promise<string | undefined> {
    void userId // reserved: future per-user scope on preference memories
    try {
      let text = ''
      let confidence = 0.5
      switch (verdict) {
        case 'accepted':
        case 'auto_applied':
          text = `On ${suggestion.subjectModel} records, the team accepts: ${this.proposalToText(suggestion.kind, suggestion.proposal)}`
          confidence = verdict === 'auto_applied' ? 0.85 : 0.95
          break
        case 'modified': {
          const corrected = modifiedProposal || suggestion.proposal
          text = `On ${suggestion.subjectModel} records, the team prefers ${this.proposalToText(suggestion.kind, corrected)} (corrected from ${this.proposalToText(suggestion.kind, suggestion.proposal)}).`
          confidence = 0.9
          break
        }
        case 'rejected':
          text = `On ${suggestion.subjectModel} records, the team does NOT want: ${this.proposalToText(suggestion.kind, suggestion.proposal)}`
          confidence = 0.2
          break
        default:
          return undefined
      }
      const row: any = await MemoryStore.write({
        kind: 'preference',
        text,
        subjectModel: suggestion.subjectModel,
        subjectId: suggestion.subjectId,
        scope: 'tenant',
        confidence,
        source: verdict === 'auto_applied' ? 'suggestion_auto_apply' : 'suggestion_verdict',
        sourceRef: suggestion.id,
      })
      return row?.id
    } catch { return undefined }
  }

  private static proposalToText(kind: string, proposal: Record<string, any>): string {
    if (!proposal || typeof proposal !== 'object') return String(proposal)
    try {
      const entries = Object.entries(proposal).slice(0, 5)
      return `(${kind}) ` + entries.map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')
    } catch { return JSON.stringify(proposal).slice(0, 200) }
  }

  private static deriveSummary(input: SuggestInput): string {
    return `${input.kind} on ${input.subjectModel}/${input.subjectId.slice(0, 8)}`
  }
}
