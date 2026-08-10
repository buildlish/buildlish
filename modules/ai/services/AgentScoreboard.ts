import { eventBus } from '@buildlish/core'
import { AiRun } from '../models/AiRun.model'
import { AiSuggestion } from '../models/AiSuggestion.model'

/**
 * AgentScoreboard — rolling success metric per agent code.
 *
 * Signals:
 *   • `ai_runs.status` (`'success' | 'error' | 'cancelled'`) — wins / losses
 *   • Tool-call count + duration — efficiency proxy
 *   • `ai_suggestions.status` verdicts (`accepted` / `rejected`) — user signal
 *
 * Aggregates a rolling window (last N runs, default 200) and exposes
 * `scoreFor(agentCode)` so `agent_route` can prefer agents that have
 * been working out. The window is in-memory; it rebuilds on boot by
 * pulling the last N rows from `ai_runs`.
 *
 * No write-back to the database — the scoreboard is a hint, not a
 * permission. We don't want a single bad day to disable an agent.
 */
export interface AgentScore {
  agentCode: string
  totalRuns: number
  successRate: number
  avgTools: number
  avgDurationMs: number
  acceptedVerdicts: number
  rejectedVerdicts: number
  /** Composite 0..1 the router multiplies by its base confidence. */
  composite: number
  /** Most recent run timestamp seen — for stale detection. */
  lastSeen: string | null
}

const DEFAULT_WINDOW = 200

export class AgentScoreboard {
  private static window = DEFAULT_WINDOW
  private static byAgent = new Map<string, AgentScore>()
  private static started = false

  /** Seed the in-memory map from the last `window` AiRun rows. Then
   *  subscribe to lifecycle events so subsequent runs update live. */
  static async start(window = DEFAULT_WINDOW): Promise<void> {
    if (this.started) return
    this.started = true
    this.window = window
    try {
      const runs: any[] = await (AiRun as any).findAll({ limit: window } as any).catch(() => [])
      for (const r of runs) this.ingestRun(r)
    } catch { /* tolerate */ }

    // Hook into the event bus — each AiRun emits status changes; the
    // suggestion verdict path emits its own. Both feed the same map.
    try {
      ;(eventBus as any).on?.('ai_runs.afterUpdate', (payload: any) => this.ingestRun(payload?.record ?? payload))
      ;(eventBus as any).on?.('ai_runs.afterCreate', (payload: any) => this.ingestRun(payload?.record ?? payload))
      ;(eventBus as any).on?.('ai_suggestions.afterUpdate', (payload: any) => this.ingestVerdict(payload?.record ?? payload))
    } catch { /* event bus shape varies; running without live updates still works after a restart */ }
  }

  static scoreFor(agentCode: string): AgentScore | null {
    return this.byAgent.get(agentCode) ?? null
  }

  static listAll(): AgentScore[] {
    return Array.from(this.byAgent.values()).sort((a, b) => b.composite - a.composite)
  }

  /** Snapshot of where things stand — used by the admin UI / cron. */
  static snapshot(): { window: number; agents: AgentScore[] } {
    return { window: this.window, agents: this.listAll() }
  }

  // ── Internals ────────────────────────────────────────────────────

  private static ingestRun(run: any): void {
    const code = String(run?.agentCode || '').trim()
    if (!code) return
    const prev = this.byAgent.get(code) ?? this.blankScore(code)
    const succeeded = run.status === 'success' || run.status === 'completed'
    const tools = Array.isArray(run.toolCalls) ? run.toolCalls.length : (run.toolCallCount ?? 0)
    const duration = Number(run.durationMs ?? 0)

    const next: AgentScore = {
      ...prev,
      totalRuns: prev.totalRuns + 1,
      successRate: rollingRate(prev.successRate, prev.totalRuns, succeeded ? 1 : 0),
      avgTools: rollingAvg(prev.avgTools, prev.totalRuns, tools),
      avgDurationMs: rollingAvg(prev.avgDurationMs, prev.totalRuns, duration),
      lastSeen: run.updatedAt ?? run.createdAt ?? new Date().toISOString(),
    }
    next.composite = this.composite(next)
    this.byAgent.set(code, next)
  }

  private static ingestVerdict(suggestion: any): void {
    const code = String(suggestion?.agentCode || '').trim()
    if (!code) return
    const prev = this.byAgent.get(code) ?? this.blankScore(code)
    const next = { ...prev }
    if (suggestion?.status === 'accepted' || suggestion?.status === 'auto_applied') next.acceptedVerdicts++
    if (suggestion?.status === 'rejected') next.rejectedVerdicts++
    next.composite = this.composite(next)
    this.byAgent.set(code, next)
  }

  private static blankScore(agentCode: string): AgentScore {
    return {
      agentCode,
      totalRuns: 0,
      successRate: 0,
      avgTools: 0,
      avgDurationMs: 0,
      acceptedVerdicts: 0,
      rejectedVerdicts: 0,
      composite: 0,
      lastSeen: null,
    }
  }

  /**
   * Composite score = 0.6 * successRate + 0.3 * verdictRate +
   * 0.1 * efficiency (capped). Range 0..1.
   *
   *   • verdictRate = accepted / (accepted + rejected), 0.5 when none
   *   • efficiency  = 1 / (1 + avgTools / 8) — fewer tools = more efficient
   */
  private static composite(s: AgentScore): number {
    const verdictTotal = s.acceptedVerdicts + s.rejectedVerdicts
    const verdictRate = verdictTotal === 0 ? 0.5 : s.acceptedVerdicts / verdictTotal
    const efficiency = 1 / (1 + (s.avgTools || 0) / 8)
    return clamp01(0.6 * s.successRate + 0.3 * verdictRate + 0.1 * efficiency)
  }
}

function rollingAvg(prev: number, prevCount: number, value: number): number {
  if (prevCount <= 0) return value
  return (prev * prevCount + value) / (prevCount + 1)
}
function rollingRate(prev: number, prevCount: number, hit: number): number {
  return rollingAvg(prev, prevCount, hit)
}
function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(1, n))
}
