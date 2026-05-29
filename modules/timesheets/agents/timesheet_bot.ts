/**
 * Timesheet Bot — module-level AI agent.
 *
 * Auto-classifies free-text time entries into project/task, reminds users
 * who haven't submitted on Friday, flags anomalies (impossible totals,
 * duplicate entries, billable mismatches), and answers natural-language
 * "where did my week go" queries.
 */

import type { AgentContext, AgentResult } from '../../projects/agents/concierge.js'
export type { AgentContext, AgentResult } from '../../projects/agents/concierge.js'

export default async function handle(ctx: AgentContext): Promise<AgentResult> {
  switch (ctx.intent) {
    case 'classify time entry':   return classifyEntry(ctx)
    case 'remind to submit':      return remindToSubmit(ctx)
    case 'flag anomalies':        return flagAnomalies(ctx)
    case 'summarise weekly hours':return summariseWeek(ctx)
    case 'auto-fill from calendar': return autoFillFromCalendar(ctx)
    default:
      return { message: `Timesheet Bot doesn't yet handle "${ctx.intent}".` }
  }
}

async function classifyEntry(ctx: AgentContext): Promise<AgentResult> {
  const text = ctx.query
  if (!text) return { message: 'Tell me what you worked on.' }

  const projects: any[] = await ctx.tools.search('projects', [['state', 'in', ['in_progress', 'on_hold']]], { limit: 50 })
  const tasks: any[] = await ctx.tools.search('project_tasks', [['state', 'not in', ['done', 'cancelled']]], { limit: 100 })

  const prompt = [
    `Classify this time entry into the best matching project and task.`,
    `User text: "${text}"`,
    ``,
    `Active projects:`,
    ...projects.map((p) => `  - id=${p.id}: ${p.code} ${p.name}`),
    ``,
    `Open tasks:`,
    ...tasks.slice(0, 30).map((t) => `  - id=${t.id}: ${t.name} (project ${t.projectId})`),
    ``,
    `Reply with JSON: {"projectId":"...", "taskId":"...", "hours":N, "activityType":"...", "confidence":0..1}`,
  ].join('\n')

  const raw = await ctx.llm.complete(prompt, { temperature: 0.1 })
  let parsed: any = {}
  try { parsed = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] || '{}') } catch { /* ignore */ }

  return {
    message:
      `Suggested classification: project ${parsed.projectId || '—'}, task ${parsed.taskId || '—'}, ` +
      `${parsed.hours || '?'}h ${parsed.activityType || ''} (confidence ${parsed.confidence ?? '?'}).`,
    suggestedActions: parsed.projectId
      ? [{
          label: 'Create time entry',
          model: 'ts_time_entries',
          method: 'create',
          payload: {
            description: text,
            projectId: parsed.projectId,
            taskId: parsed.taskId,
            hours: parsed.hours,
            activityType: parsed.activityType,
            entryDate: new Date().toISOString().slice(0, 10),
            source: 'agent',
            aiClassified: true,
            aiConfidence: parsed.confidence,
          },
        }]
      : [],
  }
}

async function remindToSubmit(ctx: AgentContext): Promise<AgentResult> {
  const overdue: any[] = await ctx.tools.search('ts_timesheets', [
    ['state', '=', 'draft'],
    ['periodEnd', '<', new Date().toISOString().slice(0, 10)],
  ], { limit: 100 })
  if (!overdue.length) return { message: 'All timesheets are submitted on time. 🎉' }
  return {
    message:
      `${overdue.length} timesheet(s) are still in draft past their period end.\n\n` +
      overdue.slice(0, 10).map((t: any) => `• ${t.name} (user ${t.userId}, ${t.totalHours || 0}h)`).join('\n'),
    citations: overdue.map((t: any) => ({ model: 'ts_timesheets', id: t.id, label: t.name })),
    suggestedActions: [
      { label: 'Send reminder emails', model: 'ts_timesheets', method: 'sendReminders', ids: overdue.map((t: any) => t.id) },
    ],
  }
}

async function flagAnomalies(ctx: AgentContext): Promise<AgentResult> {
  const today = new Date().toISOString().slice(0, 10)
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
  const entries: any[] = await ctx.tools.search('ts_time_entries', [
    ['entryDate', '>=', weekAgo],
    ['entryDate', '<=', today],
  ], { limit: 500 })

  const flagged: any[] = []
  // > 16 hours in a day
  const byUserDay = new Map<string, number>()
  for (const e of entries) {
    const key = `${e.userId}|${e.entryDate}`
    byUserDay.set(key, (byUserDay.get(key) || 0) + Number(e.hours || 0))
  }
  for (const [key, total] of byUserDay) {
    if (total > 16) flagged.push({ kind: 'over_16h', key, total })
  }
  // Zero-hour entries
  for (const e of entries) {
    if (Number(e.hours || 0) === 0) flagged.push({ kind: 'zero_hours', id: e.id })
  }
  // Billable but no rate
  for (const e of entries) {
    if (e.isBillable && !e.hourlyRate) flagged.push({ kind: 'missing_rate', id: e.id })
  }

  if (!flagged.length) return { message: 'No anomalies in this week\'s entries.' }
  return {
    message:
      `${flagged.length} anomaly/anomalies found:\n\n` +
      flagged.slice(0, 20).map((f) => `• ${f.kind}: ${f.key || f.id}${f.total ? ` (${f.total}h)` : ''}`).join('\n'),
    metrics: { anomalies: flagged.length },
  }
}

async function summariseWeek(ctx: AgentContext): Promise<AgentResult> {
  const userId = ctx.userId
  const weekStart = startOfIsoWeek(new Date()).toISOString().slice(0, 10)
  const entries: any[] = await ctx.tools.search('ts_time_entries', [
    ['userId', '=', userId],
    ['entryDate', '>=', weekStart],
  ], { limit: 200 })
  if (!entries.length) return { message: 'No time logged this week yet.' }

  const total    = entries.reduce((a, e) => a + Number(e.hours || 0), 0)
  const billable = entries.filter((e) => e.isBillable).reduce((a, e) => a + Number(e.hours || 0), 0)
  const byProject = new Map<string, number>()
  for (const e of entries) byProject.set(e.projectId, (byProject.get(e.projectId) || 0) + Number(e.hours || 0))

  const lines = [...byProject.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([pid, hrs]) => `  • project ${pid}: ${hrs.toFixed(1)}h`)

  return {
    message:
      `**Your week so far** (since ${weekStart}):\n\n` +
      `Total: ${total.toFixed(1)}h · Billable: ${billable.toFixed(1)}h\n\n` +
      `By project:\n${lines.join('\n')}`,
    metrics: { totalHours: total, billableHours: billable, projectCount: byProject.size },
  }
}

async function autoFillFromCalendar(_ctx: AgentContext): Promise<AgentResult> {
  return {
    message:
      'Calendar import isn\'t wired yet. Connect a Google/Microsoft calendar in Settings → Integrations to ' +
      'let me convert meeting blocks into time entries automatically.',
  }
}

// ─────────────────────────────────────────────────────────────────────
function startOfIsoWeek(d: Date): Date {
  const dt = new Date(d)
  const day = dt.getDay()
  const diff = day === 0 ? -6 : 1 - day
  dt.setDate(dt.getDate() + diff)
  dt.setHours(0, 0, 0, 0)
  return dt
}
