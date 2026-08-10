/**
 * aiInsights — produces actionable insights from a model's data.
 *
 * Strategy: run a small set of aggregate queries against the model
 * (count, primary status breakdown, top relations, trend by week),
 * then apply rules to surface the noteworthy patterns. Each insight
 * has a category (info / warning / opportunity / risk) so the UI can
 * style them consistently.
 *
 * The generator is structured so an LLM step can be inserted between
 * `gather()` and `summarize()` — the LLM gets the gathered facts as
 * JSON and emits a polished narrative + recommendations. For now the
 * `summarize()` step is pure rules so the panel works offline.
 */

import type { SchemaAnalysis } from './modelSchemaAnalyzer'
import { modelToEndpoint } from '@/lib/utils'

export type InsightCategory = 'info' | 'warning' | 'opportunity' | 'risk'

export interface Insight {
  id: string
  category: InsightCategory
  title: string
  body: string
  recommendation?: string
  /** Optional metric snippet shown beside the insight. */
  metric?: { label: string; value: string }
}

export interface GatheredFacts {
  total: number
  statusBreakdown?: Array<{ label: string; value: number; percent: number }>
  topRelation?: { field: string; label: string; entries: Array<{ label: string; value: number; percent: number }> }
  weekOverWeek?: { current: number; prior: number; deltaPct: number }
  averageAmount?: { field: string; value: number }
}

interface GatherOpts {
  token: string
  /** Domain to AND with all queries — lets the insights panel respect
   *  the dashboard's active filter row. */
  domain?: any[]
}

async function aggregate(
  endpoint: string,
  body: any,
  token: string,
): Promise<{ rows: any[]; total?: any } | null> {
  try {
    const res = await fetch(`/api/v1/${endpoint}/aggregate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) return null
    const json = await res.json()
    return json.data || null
  } catch {
    return null
  }
}

export async function gatherFacts(a: SchemaAnalysis, opts: GatherOpts): Promise<GatheredFacts> {
  const endpoint = modelToEndpoint(a.model)
  const domain = opts.domain && opts.domain.length > 0 ? opts.domain : undefined
  const facts: GatheredFacts = { total: 0 }

  // Total count.
  const totalRes = await aggregate(endpoint, {
    measures: [{ fn: 'count', field: 'id', alias: 'total' }],
    domain,
  }, opts.token)
  facts.total = Number(totalRes?.rows?.[0]?.total ?? 0)

  // Status breakdown.
  if (a.primaryStatusField && facts.total > 0) {
    const res = await aggregate(endpoint, {
      measures: [{ fn: 'count', field: 'id', alias: 'count' }],
      groupBy: [a.primaryStatusField],
      domain,
      orderBy: '-count',
      limit: 10,
    }, opts.token)
    if (res?.rows && res.rows.length > 0) {
      const total = res.rows.reduce((s, r) => s + Number(r.count || 0), 0) || 1
      facts.statusBreakdown = res.rows.map(r => ({
        label: String(r[a.primaryStatusField!] ?? '—'),
        value: Number(r.count || 0),
        percent: (Number(r.count || 0) / total) * 100,
      }))
    }
  }

  // Top relation breakdown.
  const rel = a.relations[0]
  if (rel && facts.total > 0) {
    const res = await aggregate(endpoint, {
      measures: [{ fn: 'count', field: 'id', alias: 'count' }],
      groupBy: [rel.field],
      domain,
      orderBy: '-count',
      limit: 5,
    }, opts.token)
    if (res?.rows && res.rows.length > 0) {
      const total = res.rows.reduce((s, r) => s + Number(r.count || 0), 0) || 1
      facts.topRelation = {
        field: rel.field, label: rel.label,
        entries: res.rows.map(r => ({
          label: String(r[rel.field] ?? '—'),
          value: Number(r.count || 0),
          percent: (Number(r.count || 0) / total) * 100,
        })),
      }
    }
  }

  // Week-over-week comparison on count.
  if (a.primaryDateField) {
    const now = new Date()
    const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7)
    const twoWeeksAgo = new Date(now); twoWeeksAgo.setDate(now.getDate() - 14)
    const [currentRes, priorRes] = await Promise.all([
      aggregate(endpoint, {
        measures: [{ fn: 'count', field: 'id', alias: 'c' }],
        domain: [...(domain || []), [a.primaryDateField, '>=', weekAgo.toISOString()]],
      }, opts.token),
      aggregate(endpoint, {
        measures: [{ fn: 'count', field: 'id', alias: 'c' }],
        domain: [
          ...(domain || []),
          [a.primaryDateField, '>=', twoWeeksAgo.toISOString()],
          [a.primaryDateField, '<', weekAgo.toISOString()],
        ],
      }, opts.token),
    ])
    const current = Number(currentRes?.rows?.[0]?.c ?? 0)
    const prior = Number(priorRes?.rows?.[0]?.c ?? 0)
    const deltaPct = prior === 0 ? (current === 0 ? 0 : 100) : ((current - prior) / Math.abs(prior)) * 100
    facts.weekOverWeek = { current, prior, deltaPct }
  }

  // Average money — uses the primary amount field.
  if (a.primaryAmountField) {
    const res = await aggregate(endpoint, {
      measures: [{ fn: 'avg', field: a.primaryAmountField, alias: 'avg' }],
      domain,
    }, opts.token)
    facts.averageAmount = {
      field: a.primaryAmountField,
      value: Number(res?.rows?.[0]?.avg ?? 0),
    }
  }

  return facts
}

// ── Rule-based summarisation ──────────────────────────────────────

export function summarize(a: SchemaAnalysis, facts: GatheredFacts): Insight[] {
  const insights: Insight[] = []

  if (facts.total === 0) {
    insights.push({
      id: 'empty', category: 'info',
      title: 'No data yet',
      body: `The ${a.model} model has no records in the current filter window.`,
      recommendation: 'Adjust the date range or remove filters to see historical data.',
    })
    return insights
  }

  // Status concentration — flag when one bucket dominates.
  if (facts.statusBreakdown && facts.statusBreakdown.length > 0) {
    const top = facts.statusBreakdown[0]!
    if (top.percent >= 60) {
      insights.push({
        id: 'status_dominant', category: 'info',
        title: `Most common status: "${top.label}"`,
        body: `${top.percent.toFixed(0)}% of records (${top.value} of ${facts.total}) are in the "${top.label}" bucket.`,
        recommendation: top.percent >= 80
          ? 'Such a concentrated distribution often hides workflow friction — investigate why records aren\'t advancing.'
          : 'Worth understanding what makes this stage sticky before optimising elsewhere.',
        metric: { label: top.label, value: `${top.percent.toFixed(0)}%` },
      })
    }
    // Underused statuses — only one bucket present means the others
    // are never used or the workflow has degenerated.
    if (facts.statusBreakdown.length === 1 && (a.measures.length > 1)) {
      insights.push({
        id: 'status_single', category: 'warning',
        title: 'Only one status is in use',
        body: `Every record sits in "${facts.statusBreakdown[0]!.label}". The other workflow states aren\'t being reached.`,
        recommendation: 'Check the workflow automation or training — records should progress through multiple stages.',
      })
    }
  }

  // Week-over-week direction.
  if (facts.weekOverWeek) {
    const { current, prior, deltaPct } = facts.weekOverWeek
    if (Math.abs(deltaPct) >= 20 || (prior === 0 && current > 0)) {
      const direction = deltaPct > 0 ? 'up' : 'down'
      const category: InsightCategory = direction === 'up' ? 'opportunity' : (deltaPct <= -50 ? 'risk' : 'warning')
      insights.push({
        id: 'wow', category,
        title: `Volume ${direction} ${Math.abs(deltaPct).toFixed(0)}% week-over-week`,
        body: `${current} new records this week vs ${prior} the previous week.`,
        recommendation: direction === 'up'
          ? 'Check whether the upstream channel can sustain this rate.'
          : 'Investigate why volume slowed — pricing, channel issues, or seasonality.',
        metric: { label: 'This week', value: String(current) },
      })
    }
  }

  // Top relation — surface the largest customer / category / source.
  if (facts.topRelation && facts.topRelation.entries.length > 0) {
    const top = facts.topRelation.entries[0]!
    if (top.percent >= 30) {
      const category: InsightCategory = top.percent >= 60 ? 'risk' : 'info'
      insights.push({
        id: 'relation_concentration', category,
        title: `Concentrated by ${facts.topRelation.label.toLowerCase()}`,
        body: `${top.percent.toFixed(0)}% of records are tied to "${top.label}".`,
        recommendation: top.percent >= 60
          ? 'High concentration risk — diversifying reduces single-point-of-failure exposure.'
          : `Use this as the anchor relationship when prioritising work on this ${a.model}.`,
        metric: { label: top.label, value: `${top.percent.toFixed(0)}%` },
      })
    }
  }

  // Average amount — give a sense of scale.
  if (facts.averageAmount && facts.averageAmount.value > 0) {
    insights.push({
      id: 'avg_amount', category: 'info',
      title: 'Typical size',
      body: `Average ${facts.averageAmount.field} is ${facts.averageAmount.value.toFixed(2)} across ${facts.total} records.`,
      metric: { label: 'Avg', value: facts.averageAmount.value.toFixed(2) },
    })
  }

  // Schema-level hint when the model exposes very few groupable fields
  // — useful for ops moaning "I have nothing to filter by".
  if (a.groupBys.length === 0) {
    insights.push({
      id: 'no_groups', category: 'warning',
      title: 'No groupable dimensions on this model',
      body: 'The schema doesn\'t expose any enum, selection, or relation fields, so breakdowns are limited.',
      recommendation: 'Consider adding a status enum or category relation to make this model dashboard-friendly.',
    })
  }

  return insights
}
