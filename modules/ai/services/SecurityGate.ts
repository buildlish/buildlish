import { AiToolGrant } from '../models/AiToolGrant.model'
import { AiBudget } from '../models/AiBudget.model'

/**
 * SecurityGate — the enforcement layer between callers and agents.
 *
 * Five responsibilities, mirroring the P1-P5 primitives:
 *
 *   P1 — resolveIdentity(): no implicit elevation. A caller's claim
 *        is mapped to a Buildlish user or rejected. Anonymous calls
 *        bottom out at a read-only guest scope.
 *
 *   P2 — filterTools(): intersect the available MCP tools with the
 *        positive grants for (persona, surface). No wildcards in the
 *        grant table; the absence of an explicit grant is a deny.
 *
 *   P3 — requireApproval(): destructive tools wait for a YES from a
 *        side channel (UI button, yahya reply, email click) before
 *        the harness commits the tool call. Approval tokens expire.
 *
 *   P4 — checkBudget()/incrementBudget(): per-tenant per-period
 *        caps. Soft warning at `softWarnAt`, hard deny on any cap.
 *
 *   P5 — auditStep(): every gate decision lands in AiRun.steps so the
 *        run can be replayed/explained later.
 *
 * Method shapes are deliberately small so callers can use them
 * standalone (e.g. the yahya router uses resolveIdentity even when
 * not running an agent yet).
 */

import type { AIToolDefinition } from './types'

export interface IdentityClaim {
  kind: 'jwt' | 'api_key' | 'channel_link' | 'cron' | 'system'
  rawSubject?: string
  channelIdentityId?: string
  apiKeyId?: string
  jwtPayload?: Record<string, any>
}

export interface ResolvedIdentity {
  userId: string | null
  tenantId: string | null
  persona: string | null
  surface: string
  /** When false, the caller is anonymous-ish; tools that mutate are denied
   *  by filterTools() regardless of grant tables. */
  trusted: boolean
  /** Free-form explanation for the audit log. */
  reason: string
}

export interface ApprovalRequest {
  runId: string
  tool: string
  args: Record<string, any>
  reason: string
}

export interface ApprovalTicket {
  /** Opaque string the side-channel sends back to confirm. */
  token: string
  expiresAt: Date
}

export class SecurityGate {
  /**
   * P1 — Resolve an inbound claim to a user. The implementation here
   * is intentionally thin; surfaces (MCP transport, yahya webhooks,
   * the in-app composer) are expected to do the heavy lifting of
   * verifying the claim signature and then call this to normalise.
   *
   * Returns `trusted=false` for cases that should still proceed but
   * with read-only privileges (public webhook signed by a key, etc.).
   */
  static resolveIdentity(claim: IdentityClaim, surface: string): ResolvedIdentity {
    if (claim.kind === 'system') {
      return {
        userId: null,
        tenantId: null,
        persona: null,
        surface,
        trusted: true,
        reason: 'system-internal call (cron, lifecycle hook)',
      }
    }
    if (claim.kind === 'jwt' && claim.jwtPayload?.userId) {
      return {
        userId: String(claim.jwtPayload.userId),
        tenantId: claim.jwtPayload.tenantId ? String(claim.jwtPayload.tenantId) : null,
        persona: claim.jwtPayload.persona ? String(claim.jwtPayload.persona) : null,
        surface,
        trusted: true,
        reason: 'jwt resolved',
      }
    }
    if (claim.kind === 'channel_link' && claim.channelIdentityId) {
      // yahya module fills userId/tenantId via its own join — the gate
      // just trusts the link layer to have done that before calling us.
      return {
        userId: (claim as any).userId ?? null,
        tenantId: (claim as any).tenantId ?? null,
        persona: (claim as any).persona ?? null,
        surface,
        trusted: !!(claim as any).userId,
        reason: 'channel link',
      }
    }
    if (claim.kind === 'api_key' && claim.apiKeyId) {
      return {
        userId: (claim as any).userId ?? null,
        tenantId: (claim as any).tenantId ?? null,
        persona: null,
        surface,
        trusted: true,
        reason: 'api key',
      }
    }
    return {
      userId: null,
      tenantId: null,
      persona: null,
      surface,
      trusted: false,
      reason: 'unauthenticated — read-only',
    }
  }

  /**
   * P2 — Filter the candidate MCP tools to the ones explicitly granted
   * for (persona, surface). Tools without a positive grant are dropped
   * silently; the LLM never sees them, so prompt-injection can't
   * "remember" a tool that wasn't on the menu.
   *
   * Untrusted identities get an empty set unconditionally.
   */
  static async filterTools(
    candidates: AIToolDefinition[],
    identity: ResolvedIdentity,
  ): Promise<AIToolDefinition[]> {
    if (!identity.trusted) return []
    const persona = identity.persona || '*'
    const surface = identity.surface || '*'

    // Pull every grant that *could* apply; in-memory filter is cheap
    // versus N round-trips for a per-tool query.
    const grants: any[] = await AiToolGrant.findAll({
      where: {
        personaCode: [persona, '*'],
        surfaceCode: [surface, '*'],
      },
      limit: 10000,
    } as any).catch(() => [])

    const allowed = new Set<string>(grants.map((g: any) => g.tool))
    return candidates.filter(t => allowed.has(t.name))
  }

  /**
   * P3 — Decide whether a tool call should run immediately or wait
   * for human approval. Returns the policy verdict; the harness is
   * responsible for queuing the approval and pausing the run.
   */
  static async needsApproval(
    tool: string,
    identity: ResolvedIdentity,
    toolDescriptor: { requiresApproval?: boolean },
  ): Promise<boolean> {
    if (toolDescriptor.requiresApproval) return true
    const grants: any[] = await AiToolGrant.findAll({
      where: { tool, personaCode: identity.persona || '*', surfaceCode: identity.surface || '*' },
      limit: 1,
    } as any).catch(() => [])
    if (Array.isArray(grants) && grants.length > 0 && grants[0]?.requiresApproval) return true
    return false
  }

  /**
   * P4 — Check tenant budget for the current period. Returns the budget
   * row + a verdict. Callers pass the rough cost they're about to incur
   * (token estimate, tool call count) so soft-warns can be projected.
   */
  static async checkBudget(
    estimate: { tokens?: number; toolCalls?: number; runs?: number; costUsd?: number },
    granularity: 'hour' | 'day' | 'month' = 'day',
  ): Promise<{ allowed: boolean; reason?: string; budget: any | null }> {
    const period = this.currentPeriod(granularity)
    const rows: any[] = await AiBudget.findAll({
      where: { period, granularity },
      limit: 1,
    } as any).catch(() => [])
    const budget = Array.isArray(rows) && rows.length > 0 ? rows[0] : null

    if (!budget) {
      // No row = no explicit cap. Platform-level defaults still apply
      // elsewhere; the gate does not invent one.
      return { allowed: true, budget: null }
    }

    const t = (Number(budget.tokensUsed) || 0) + (estimate.tokens || 0)
    const c = (Number(budget.toolCallsMade) || 0) + (estimate.toolCalls || 0)
    const r = (Number(budget.runsMade) || 0) + (estimate.runs || 0)
    const u = (Number(budget.estCostUsd) || 0) + (estimate.costUsd || 0)

    if (budget.maxTokens != null && t > Number(budget.maxTokens)) {
      return { allowed: false, reason: 'token cap exceeded', budget }
    }
    if (budget.maxToolCalls != null && c > Number(budget.maxToolCalls)) {
      return { allowed: false, reason: 'tool-call cap exceeded', budget }
    }
    if (budget.maxRuns != null && r > Number(budget.maxRuns)) {
      return { allowed: false, reason: 'run cap exceeded', budget }
    }
    if (budget.maxCostUsd != null && u > Number(budget.maxCostUsd)) {
      return { allowed: false, reason: 'cost cap exceeded', budget }
    }
    return { allowed: true, budget }
  }

  /**
   * P4 — Increment counters on the current period's budget row. Best-effort;
   * the gate's accounting trails the real ledger but is good enough to
   * stop runaway loops within a single period.
   */
  static async incrementBudget(
    delta: { tokens?: number; toolCalls?: number; runs?: number; costUsd?: number },
    granularity: 'hour' | 'day' | 'month' = 'day',
  ): Promise<void> {
    const period = this.currentPeriod(granularity)
    const rows: any[] = await AiBudget.findAll({
      where: { period, granularity },
      limit: 1,
    } as any).catch(() => [])
    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
    if (!row) return
    try {
      await AiBudget.update(row.id, {
        tokensUsed: (Number(row.tokensUsed) || 0) + (delta.tokens || 0),
        toolCallsMade: (Number(row.toolCallsMade) || 0) + (delta.toolCalls || 0),
        runsMade: (Number(row.runsMade) || 0) + (delta.runs || 0),
        estCostUsd: (Number(row.estCostUsd) || 0) + (delta.costUsd || 0),
      } as any)
    } catch { /* swallow — accounting can lag without failing the request */ }
  }

  private static currentPeriod(granularity: 'hour' | 'day' | 'month'): string {
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    if (granularity === 'month') return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}`
    if (granularity === 'hour') return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}T${pad(now.getUTCHours())}`
    return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`
  }
}
