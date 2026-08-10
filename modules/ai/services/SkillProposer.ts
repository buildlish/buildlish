import { AiRun } from '../models/AiRun.model'
import { AiSuggestion } from '../models/AiSuggestion.model'

/**
 * SkillProposer — periodic scan over recent successful runs that
 * surfaces repeated tool-call sequences as candidate skills.
 *
 * Heuristic:
 *   1. Walk the last `window` AiRun rows where status === 'success'.
 *   2. Extract each run's tool sequence as a comma-joined signature.
 *   3. Count occurrences. Any signature seen >= `threshold` times
 *      across >= `minDistinctUsers` users becomes a proposal.
 *   4. Write one AiSuggestion of kind `other` with proposal
 *      `{ tools, sampleAgentCode, suggestedSkillName }`. The
 *      review queue surfaces it; humans approve → the scaffolder
 *      writes `modules/<m>/ai/skills/<name>.ts`.
 *
 * Idempotent: each signature can only generate one open suggestion
 * at a time (we check for `subjectId === signatureHash` before
 * inserting).
 *
 * Run via cron or AiModule.discoverSkills follow-up — NOT on every
 * boot. Cheap enough (one findAll over recent runs) to run hourly.
 */

export interface ProposerOptions {
  window?: number
  threshold?: number
  minDistinctUsers?: number
  maxProposals?: number
}

export interface SkillProposal {
  signature: string
  tools: string[]
  count: number
  distinctUsers: number
  sampleAgentCode: string | null
  suggestedSkillName: string
}

export class SkillProposer {
  static async scan(options: ProposerOptions = {}): Promise<SkillProposal[]> {
    const window = options.window ?? 500
    const threshold = options.threshold ?? 5
    const minDistinctUsers = options.minDistinctUsers ?? 2
    const maxProposals = options.maxProposals ?? 10

    try {
      const runs: any[] = await (AiRun as any).findAll({
        where: { status: 'success' },
        limit: window,
      } as any).catch(() => [])

      const buckets = new Map<string, {
        tools: string[]
        count: number
        users: Set<string>
        agents: Map<string, number>
      }>()
      for (const run of runs) {
        const tools = extractToolSequence(run)
        if (tools.length < 2) continue
        const signature = tools.join(',')
        const bucket = buckets.get(signature) ?? {
          tools,
          count: 0,
          users: new Set<string>(),
          agents: new Map<string, number>(),
        }
        bucket.count++
        if (run.userId) bucket.users.add(String(run.userId))
        if (run.agentCode) bucket.agents.set(run.agentCode, (bucket.agents.get(run.agentCode) ?? 0) + 1)
        buckets.set(signature, bucket)
      }

      const candidates: SkillProposal[] = []
      for (const [signature, b] of buckets.entries()) {
        if (b.count < threshold) continue
        if (b.users.size < minDistinctUsers) continue
        candidates.push({
          signature,
          tools: b.tools,
          count: b.count,
          distinctUsers: b.users.size,
          sampleAgentCode: mostCommonKey(b.agents),
          suggestedSkillName: suggestSkillName(b.tools),
        })
      }
      candidates.sort((a, b) => b.count - a.count)
      const top = candidates.slice(0, maxProposals)

      const written: SkillProposal[] = []
      for (const proposal of top) {
        const subjectId = `proposal:${hash(proposal.signature)}`
        const existing: any[] = await (AiSuggestion as any).findAll({
          where: { subjectId, status: 'pending' },
          limit: 1,
        } as any).catch(() => [])
        if (Array.isArray(existing) && existing.length > 0) continue
        try {
          await (AiSuggestion as any).create({
            subjectModel: 'ai_skill_proposal',
            subjectId,
            kind: 'other',
            status: 'pending',
            summary: `Repeated pattern: ${proposal.suggestedSkillName} (${proposal.tools.join(' → ')})`,
            explanation: `Seen ${proposal.count} times across ${proposal.distinctUsers} distinct users. Suggested skill name: ${proposal.suggestedSkillName}.`,
            proposal: {
              tools: proposal.tools,
              suggestedSkillName: proposal.suggestedSkillName,
              sampleAgentCode: proposal.sampleAgentCode,
              count: proposal.count,
              distinctUsers: proposal.distinctUsers,
            },
            confidence: Math.min(0.95, 0.3 + proposal.count * 0.05),
            agentCode: proposal.sampleAgentCode ?? undefined,
            source: 'skill_proposer',
          })
          written.push(proposal)
        } catch { /* tolerate boot timing */ }
      }
      return written
    } catch {
      return []
    }
  }
}

/**
 * SkillProposer.refactor — second pass that targets existing
 * skills whose failure rate has crept above a threshold.
 *
 * For each skill where failureCount / usageCount > rateThreshold
 * AND usageCount >= minVolume, look at the most recent failing
 * runs and propose a remedial `skill.patch` (or a deactivation).
 *
 * The proposal is an `AiSuggestion` of kind `other` with
 * `proposal.action = 'refactor_skill'`. The verdict path applies
 * the change — that's the same approval funnel users already use
 * for other AI suggestions.
 *
 * This is deliberately simple — the AI does the actual diagnosis
 * when the suggestion is accepted. We don't try to compute the
 * patch ourselves; we just flag the candidate.
 */
export class SkillRefactorProposer {
  static async scan(opts: {
    rateThreshold?: number
    minVolume?: number
    maxProposals?: number
  } = {}): Promise<Array<{ code: string; failureRate: number }>> {
    const rateThreshold = opts.rateThreshold ?? 0.4
    const minVolume = opts.minVolume ?? 10
    const maxProposals = opts.maxProposals ?? 10

    try {
      const skills: any[] = await (AiSkill as any).findAll({
        where: { isActive: true }, limit: 500,
      } as any).catch(() => [])

      const candidates = skills
        .map((s) => ({
          code: s.code,
          name: s.name,
          uc: s.usageCount ?? 0,
          fc: s.failureCount ?? 0,
          rate: (s.usageCount ?? 0) > 0 ? (s.failureCount ?? 0) / s.usageCount : 0,
        }))
        .filter((c) => c.uc >= minVolume && c.rate >= rateThreshold)
        .sort((a, b) => b.rate - a.rate)
        .slice(0, maxProposals)

      const written: Array<{ code: string; failureRate: number }> = []
      for (const c of candidates) {
        const subjectId = `refactor:${c.code}`
        const existing: any[] = await (AiSuggestion as any).findAll({
          where: { subjectId, status: 'pending' }, limit: 1,
        } as any).catch(() => [])
        if (Array.isArray(existing) && existing.length > 0) continue
        try {
          await (AiSuggestion as any).create({
            subjectModel: 'ai_skills',
            subjectId,
            kind: 'other',
            status: 'pending',
            summary: `Skill "${c.name}" failing ${Math.round(c.rate * 100)}% of the time`,
            explanation:
              `${c.fc} failures across ${c.uc} runs. Recommend a patch or deactivation.`,
            proposal: {
              action: 'refactor_skill',
              skillCode: c.code,
              failureRate: c.rate,
              suggestedRemedy: c.rate > 0.7 ? 'deactivate' : 'patch',
            },
            confidence: c.rate,
            source: 'skill_refactor_proposer',
          })
          written.push({ code: c.code, failureRate: c.rate })
        } catch { /* tolerate */ }
      }
      return written
    } catch {
      return []
    }
  }
}

function extractToolSequence(run: any): string[] {
  const calls = run?.toolCalls ?? run?.steps ?? []
  if (!Array.isArray(calls)) return []
  return calls
    .map((c: any) => c.tool || c.name)
    .filter((s: any): s is string => typeof s === 'string' && s.length > 0)
}

function mostCommonKey(m: Map<string, number>): string | null {
  let best: string | null = null
  let bestN = 0
  for (const [k, v] of m.entries()) {
    if (v > bestN) { best = k; bestN = v }
  }
  return best
}

function suggestSkillName(tools: string[]): string {
  const parts = tools.map((t) => t.split('.').pop() || t).filter(Boolean)
  return parts.join('_').replace(/[^a-z0-9_]/gi, '_').toLowerCase()
}

function hash(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
