/**
 * aiDashboardBuilder — turns a SchemaAnalysis into a ready-to-render
 * dashboard: KPI strip on top, sentiment/status breakdown, trend over
 * time, top-N by relation, recent records table. The output is exactly
 * the same `DashboardWidgetDefinition[]` shape the manual editor
 * produces, so the rest of the dashboard pipeline (layout, filters,
 * widget container) is reused as-is.
 *
 * Layout placement is intentional — the auto-grid logic in DashboardView
 * will reflow if the user resizes, but the initial coordinates put the
 * most-important widgets at the top-left.
 */

import type {
  DashboardWidgetDefinition, DashboardFilterDefinition, DashboardLayoutItem,
} from '@/types/view.types'
import type { SchemaAnalysis } from './modelSchemaAnalyzer'
import { defaultFiltersFromAnalysis } from './modelSchemaAnalyzer'

export interface AiDashboardOutput {
  widgets: DashboardWidgetDefinition[]
  filters: DashboardFilterDefinition[]
  layout: DashboardLayoutItem[]
  cols: number
  rowHeight: number
  /** A short tagline that the AI panel can use as a section subtitle. */
  summary: string
}

interface BuildOptions {
  /** Maximum widgets to include. Default 10 — keeps fresh dashboards
   *  legible; the user can add more in edit mode. */
  maxWidgets?: number
  /** Include a divider above the trend section. */
  withDividers?: boolean
}

const COLS = 12

export function buildAiDashboard(a: SchemaAnalysis, opts: BuildOptions = {}): AiDashboardOutput {
  const maxWidgets = opts.maxWidgets ?? 12
  const widgets: DashboardWidgetDefinition[] = []
  const layout: DashboardLayoutItem[] = []
  let nextId = 1
  const id = () => `ai_w${nextId++}`

  // Track the running cursor across rows so widgets pack densely.
  let cursorY = 0

  const push = (w: DashboardWidgetDefinition, slot: { x: number; y: number; w: number; h: number }) => {
    widgets.push(w)
    layout.push({ i: w.id, x: slot.x, y: slot.y, w: slot.w, h: slot.h })
  }

  // ── Row 1 — KPI strip (top metrics) ─────────────────────────────
  // We pick up to 4 measures: total count + the top 3 by priority.
  const topMeasures = a.measures.slice(0, 4)
  const kpiWidth = COLS / Math.max(1, topMeasures.length)
  topMeasures.forEach((m, idx) => {
    const widgetId = id()
    const x = Math.round(idx * kpiWidth)
    const w = Math.round((idx + 1) * kpiWidth) - x
    // Use KPI (with trend) for measures over a date; plain metric
    // otherwise. The presence of a primary date field is the signal.
    if (a.primaryDateField) {
      push({
        id: widgetId, type: 'kpi', model: a.model,
        title: m.label, measure: { fn: m.fn, field: m.field, label: m.label },
        format: m.format,
        comparison: { field: a.primaryDateField, period: 'month' },
      } as any, { x, y: cursorY, w, h: 3 })
    } else {
      push({
        id: widgetId, type: 'metric', model: a.model,
        title: m.label, measure: { fn: m.fn, field: m.field, label: m.label },
        format: m.format,
      } as any, { x, y: cursorY, w, h: 3 })
    }
  })
  if (topMeasures.length > 0) cursorY += 3

  // Stop early if we already have everything.
  if (widgets.length >= maxWidgets) return finalize(widgets, layout, a)

  // ── Row 2 — Trend over time (line) + Primary breakdown (donut) ──
  if (a.primaryDateField && a.primaryAmountField) {
    push({
      id: id(), type: 'chart', model: a.model,
      title: 'Trend over time',
      chartType: 'line',
      groupBy: a.primaryDateField,
      measure: { fn: 'sum', field: a.primaryAmountField, label: 'Sum' },
      format: 'currency', showLegend: true, showGrid: true,
    } as any, { x: 0, y: cursorY, w: 8, h: 5 })
  } else if (a.primaryDateField) {
    push({
      id: id(), type: 'chart', model: a.model,
      title: 'Records over time',
      chartType: 'area',
      groupBy: a.primaryDateField,
      measure: { fn: 'count', field: 'id', label: 'Count' },
      format: 'integer', showGrid: true,
    } as any, { x: 0, y: cursorY, w: 8, h: 5 })
  }

  if (a.primaryStatusField) {
    const statusField = a.groupBys.find(g => g.field === a.primaryStatusField)
    push({
      id: id(), type: 'chart', model: a.model,
      title: `Distribution by ${statusField?.label.toLowerCase() || 'status'}`,
      chartType: statusField?.chartHint === 'donut' ? 'donut' : 'donut',
      groupBy: a.primaryStatusField,
      measure: { fn: 'count', field: 'id', label: 'Count' },
      format: 'integer', showLegend: true,
    } as any, { x: 8, y: cursorY, w: 4, h: 5 })
  }
  if (a.primaryDateField || a.primaryStatusField) cursorY += 5

  if (widgets.length >= maxWidgets) return finalize(widgets, layout, a)

  // ── Row 3 — Top-N by relation (horizontal bar) ─────────────────
  const topRelation = a.groupBys.find(g => g.kind === 'relation')
  if (topRelation) {
    push({
      id: id(), type: 'chart', model: a.model,
      title: `Top by ${topRelation.label.toLowerCase()}`,
      chartType: 'horizontal_bar',
      groupBy: topRelation.field,
      measure: a.primaryAmountField
        ? { fn: 'sum', field: a.primaryAmountField, label: 'Sum' }
        : { fn: 'count', field: 'id', label: 'Count' },
      format: a.primaryAmountField ? 'currency' : 'integer',
      orderBy: 'value_desc', limit: 10, showLegend: false,
    } as any, { x: 0, y: cursorY, w: 6, h: 5 })
  }

  // ── Row 3 cont — Secondary enum/selection breakdown ────────────
  const secondaryBreakdown = a.groupBys.find(
    g => (g.kind === 'enum' || g.kind === 'selection') && g.field !== a.primaryStatusField
  )
  if (secondaryBreakdown) {
    push({
      id: id(), type: 'chart', model: a.model,
      title: `By ${secondaryBreakdown.label.toLowerCase()}`,
      chartType: secondaryBreakdown.cardinality === 'low' ? 'donut' : 'horizontal_bar',
      groupBy: secondaryBreakdown.field,
      measure: { fn: 'count', field: 'id', label: 'Count' },
      format: 'integer', showLegend: true,
    } as any, { x: topRelation ? 6 : 0, y: cursorY, w: topRelation ? 6 : 12, h: 5 })
  }
  if (topRelation || secondaryBreakdown) cursorY += 5

  if (widgets.length >= maxWidgets) return finalize(widgets, layout, a)

  // ── Row 4 — Recent records list ─────────────────────────────────
  const listFields = pickListFields(a)
  push({
    id: id(), type: 'list', model: a.model,
    title: 'Recent records',
    fields: listFields,
    limit: 8,
    orderBy: a.primaryDateField ? [`-${a.primaryDateField}`] : undefined,
  } as any, { x: 0, y: cursorY, w: 12, h: 5 })

  return finalize(widgets, layout, a)
}

function pickListFields(a: SchemaAnalysis): string[] {
  const out: string[] = []
  out.push(a.nameField)
  if (a.primaryStatusField) out.push(a.primaryStatusField)
  if (a.primaryAmountField) out.push(a.primaryAmountField)
  if (a.primaryDateField) out.push(a.primaryDateField)
  // Top relation as the 5th column when available.
  const rel = a.relations[0]
  if (rel && !out.includes(rel.field)) out.push(rel.field)
  return Array.from(new Set(out)).slice(0, 5)
}

function finalize(
  widgets: DashboardWidgetDefinition[],
  layout: DashboardLayoutItem[],
  a: SchemaAnalysis,
): AiDashboardOutput {
  return {
    widgets,
    filters: defaultFiltersFromAnalysis(a, 4).map(f => ({
      field: f.field, type: f.type, label: f.label, options: f.options,
    })),
    layout,
    cols: COLS,
    rowHeight: 80,
    summary: a.description
      || `Auto-generated dashboard from ${a.model} schema — ${widgets.length} widgets, ${a.measures.length} measures available.`,
  }
}
