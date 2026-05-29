/**
 * Project Concierge — module-level AI agent.
 *
 * Declared in manifest.json under `agent`. Other agents (master orchestrator,
 * cross-module router) can delegate project-domain queries here. The
 * `handles` array in the manifest lists the intents this agent claims.
 *
 * The runtime resolves the agent by `entryPoint` and calls the default
 * export's `handle()` with a context object describing the user's query
 * and access scope.
 */

export interface AgentContext {
  intent: string                        // e.g. 'analyze project health'
  userId: string
  tenantId: string
  query: string                         // free-text user prompt
  recordIds?: string[]                  // optional in-scope records
  models?: string[]                     // which models the user is looking at
  llm: {
    complete: (prompt: string, opts?: { model?: string; temperature?: number }) => Promise<string>
  }
  tools: {
    search:  (model: string, domain: any[], opts?: { limit?: number; fields?: string[] }) => Promise<any[]>
    read:    (model: string, id: string) => Promise<any>
    count:   (model: string, domain: any[]) => Promise<number>
    update:  (model: string, id: string, patch: any) => Promise<any>
  }
}

export interface AgentResult {
  message: string
  /** Records the agent inspected — UI shows them as context chips. */
  citations?: Array<{ model: string; id: string; label?: string }>
  /** Concrete actions the user can apply (button per item). */
  suggestedActions?: Array<{ label: string; model: string; method?: string; payload?: any; ids?: string[] }>
  /** Health/score percentages for dashboard ribbon. */
  metrics?: Record<string, number | string>
}

/**
 * Single entry point. Dispatch on `intent` so the manifest's `handles`
 * stays the source of truth.
 */
export default async function handle(ctx: AgentContext): Promise<AgentResult> {
  switch (ctx.intent) {
    case 'analyze project health':        return analyzeHealth(ctx)
    case 'draft mitigation plan':         return draftMitigation(ctx)
    case 'suggest sprint scope':          return suggestSprintScope(ctx)
    case 'find blockers':                 return findBlockers(ctx)
    case 'summarise sprint review':       return summariseSprintReview(ctx)
    case 'burndown forecast':             return burndownForecast(ctx)
    default:
      return { message: `Project Concierge doesn't yet handle "${ctx.intent}". Try one of: analyze health, draft mitigation, suggest sprint scope, find blockers, sprint review summary, burndown forecast.` }
  }
}

// ─────────────────────────────────────────────────────────────────────
// Intent handlers
// ─────────────────────────────────────────────────────────────────────

async function analyzeHealth(ctx: AgentContext): Promise<AgentResult> {
  const projectId = ctx.recordIds?.[0]
  if (!projectId) return { message: 'Pick a project first.' }
  const p = await ctx.tools.read('projects', projectId)
  if (!p) return { message: 'Project not found.' }

  const overdueTasks = await ctx.tools.count('project_tasks', [
    ['projectId', '=', projectId],
    ['state', 'not in', ['done', 'cancelled']],
    ['dueDate', '<', new Date().toISOString().slice(0, 10)],
  ])
  const highRisks = await ctx.tools.count('project_risks', [
    ['projectId', '=', projectId],
    ['exposureScore', '>=', 15],
    ['state', 'not in', ['closed', 'mitigated']],
  ])
  const overBudget = Number(p.spentAmount || 0) > Number(p.budgetAmount || 0)
  const daysLeft = p.endDate ? daysBetween(new Date(), new Date(p.endDate)) : null

  let health = 100
  if (overdueTasks > 5)   health -= 25
  else if (overdueTasks)  health -= 10
  if (highRisks)          health -= 20
  if (overBudget)         health -= 30
  if (daysLeft != null && daysLeft < 14 && (p.progressPercent || 0) < 70) health -= 15
  health = Math.max(0, health)

  const status = health >= 80 ? 'Green' : health >= 50 ? 'Amber' : 'Red'

  return {
    message:
      `**${p.name}** — health **${status}** (${health}/100).\n\n` +
      `• Progress: ${p.progressPercent || 0}%\n` +
      `• Budget: ${money(p.spentAmount)} / ${money(p.budgetAmount)} ${overBudget ? '⚠️ over' : ''}\n` +
      `• Overdue tasks: ${overdueTasks}\n` +
      `• High-exposure unmitigated risks: ${highRisks}\n` +
      `• Days remaining: ${daysLeft ?? '∞'}`,
    citations: [{ model: 'projects', id: projectId, label: p.name }],
    metrics: { health, overdueTasks, highRisks, progressPercent: p.progressPercent || 0 },
  }
}

async function draftMitigation(ctx: AgentContext): Promise<AgentResult> {
  const riskId = ctx.recordIds?.[0]
  if (!riskId) return { message: 'Pick a risk first.' }
  const r = await ctx.tools.read('project_risks', riskId)
  if (!r) return { message: 'Risk not found.' }

  const prompt = [
    `Draft a concrete mitigation plan for this project risk.`,
    `Risk: ${r.name}`,
    `Category: ${r.category}`,
    `Probability: ${r.probability}, Impact: ${r.impact} (exposure ${r.exposureScore})`,
    `Description: ${r.description || '(none)'}`,
    ``,
    `Return a 4-bullet plan: detection, prevention, response, recovery. Be specific and actionable.`,
  ].join('\n')

  const plan = await ctx.llm.complete(prompt, { temperature: 0.3 })
  return {
    message: plan,
    citations: [{ model: 'project_risks', id: riskId, label: r.name }],
    suggestedActions: [
      { label: 'Save as mitigation plan', model: 'project_risks', method: 'update', ids: [riskId], payload: { mitigationPlan: plan, state: 'assessed' } },
    ],
  }
}

async function suggestSprintScope(ctx: AgentContext): Promise<AgentResult> {
  const projectId = ctx.recordIds?.[0]
  if (!projectId) return { message: 'Pick a project first.' }
  const backlog = await ctx.tools.search('project_tasks', [
    ['projectId', '=', projectId],
    ['state', 'in', ['backlog', 'todo']],
    ['sprintId', '=', null],
  ], { limit: 100 })
  if (!backlog.length) return { message: 'Backlog is empty.' }

  const totalPoints = backlog.reduce((s: number, t: any) => s + Number(t.storyPoints || 0), 0)
  const recommend = backlog
    .sort((a: any, b: any) => priorityRank(b.priority) - priorityRank(a.priority))
    .slice(0, Math.min(8, backlog.length))

  return {
    message:
      `Backlog has ${backlog.length} tasks (${totalPoints} pts).\n` +
      `Recommended for next sprint (top-priority first):\n\n` +
      recommend.map((t: any, i: number) => `${i + 1}. ${t.name} — ${t.storyPoints || '?'} pts — ${t.priority}`).join('\n'),
    citations: recommend.map((t: any) => ({ model: 'project_tasks', id: t.id, label: t.name })),
    suggestedActions: [
      { label: 'Assign all to next sprint', model: 'project_tasks', method: 'update', ids: recommend.map((t: any) => t.id), payload: { sprintId: '__next_sprint__' } },
    ],
  }
}

async function findBlockers(ctx: AgentContext): Promise<AgentResult> {
  const projectId = ctx.recordIds?.[0]
  const domain: any[] = [['state', '=', 'blocked']]
  if (projectId) domain.unshift(['projectId', '=', projectId])
  const blocked = await ctx.tools.search('project_tasks', domain, { limit: 50 })
  if (!blocked.length) return { message: 'No blocked tasks. 🎉' }
  return {
    message:
      `${blocked.length} blocked task(s):\n\n` +
      blocked.map((t: any) => `• ${t.name} (assignee ${t.assigneeId || '—'})`).join('\n'),
    citations: blocked.map((t: any) => ({ model: 'project_tasks', id: t.id, label: t.name })),
  }
}

async function summariseSprintReview(ctx: AgentContext): Promise<AgentResult> {
  const sprintId = ctx.recordIds?.[0]
  if (!sprintId) return { message: 'Pick a sprint first.' }
  const s = await ctx.tools.read('project_sprints', sprintId)
  const tasks = await ctx.tools.search('project_tasks', [['sprintId', '=', sprintId]], { limit: 200 })
  const done = tasks.filter((t: any) => t.state === 'done')
  const notDone = tasks.filter((t: any) => t.state !== 'done' && t.state !== 'cancelled')

  return {
    message:
      `**Sprint ${s?.code || sprintId} — review summary**\n\n` +
      `Goal: ${s?.goal || '—'}\n` +
      `Velocity: ${done.reduce((a: number, t: any) => a + Number(t.storyPoints || 0), 0)} / ${tasks.reduce((a: number, t: any) => a + Number(t.storyPoints || 0), 0)} pts\n` +
      `Done: ${done.length}, Incomplete: ${notDone.length}\n\n` +
      `**Highlights:** ${done.slice(0, 5).map((t: any) => t.name).join(', ') || '—'}\n` +
      `**Carry-over:** ${notDone.slice(0, 5).map((t: any) => t.name).join(', ') || '—'}`,
    citations: [{ model: 'project_sprints', id: sprintId, label: s?.name || sprintId }],
  }
}

async function burndownForecast(ctx: AgentContext): Promise<AgentResult> {
  const sprintId = ctx.recordIds?.[0]
  if (!sprintId) return { message: 'Pick a sprint first.' }
  const s: any = await ctx.tools.read('project_sprints', sprintId)
  const total = Number(s.plannedPoints || 0)
  const done = Number(s.completedPoints || 0)
  const remaining = total - done
  if (!total) return { message: 'Sprint has no planned points; can\'t forecast.' }
  const startedDays = s.startDate ? daysBetween(new Date(s.startDate), new Date()) : 1
  const totalDays = s.endDate && s.startDate ? daysBetween(new Date(s.startDate), new Date(s.endDate)) : 14
  const velocityPerDay = startedDays > 0 ? done / startedDays : 0
  const eta = velocityPerDay > 0 ? Math.ceil(remaining / velocityPerDay) : Infinity
  const onTrack = eta <= totalDays - startedDays

  return {
    message:
      `**Burndown forecast** — sprint ${s.code || sprintId}\n\n` +
      `Velocity so far: ${velocityPerDay.toFixed(2)} pts/day\n` +
      `Remaining: ${remaining} pts\n` +
      `Forecast ETA: ${isFinite(eta) ? `${eta} days` : 'no progress yet'}\n` +
      `Time left in sprint: ${totalDays - startedDays} days\n` +
      `**Verdict: ${onTrack ? '✅ on track' : '⚠️ slipping'}**`,
    metrics: { remaining, velocityPerDay, etaDays: isFinite(eta) ? eta : -1, onTrack: onTrack ? 1 : 0 },
  }
}

// ─────────────────────────────────────────────────────────────────────
const daysBetween = (a: Date, b: Date) =>
  Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24))
const money = (n: any) =>
  n == null ? '—' : Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const priorityRank = (p: string) =>
  ({ urgent: 4, critical: 4, high: 3, normal: 2, low: 1 } as Record<string, number>)[p] || 0
