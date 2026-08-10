import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Sparkles, LayoutDashboard, Edit3 } from 'lucide-react'
import { cn, modelToEndpoint } from '@/lib/utils'
import { DashboardCanvas } from './DashboardCanvas'
import { EmptyState } from '../shared/EmptyState'
import { analyzeSchema, type SchemaAnalysis, type SchemaResponse } from './ai/modelSchemaAnalyzer'
import { buildAiDashboard, type AiDashboardOutput } from './ai/aiDashboardBuilder'
import { AiInsightsPanel } from './ai/AiInsightsPanel'
import { useDashboardFilters } from './hooks/useDashboardFilters'
import type { DashboardWidgetDefinition } from '@/types/view.types'

interface InsightsViewProps {
  definition: any
  token: string
}

type Mode = 'manual' | 'ai'

/**
 * InsightsView — the **AI-powered analytics** surface.
 *
 * Reads the bound model's schema, picks measures and dimensions, builds
 * a starter dashboard, and surfaces a callout panel with rule-based
 * insights (status concentration, week-over-week direction, relation
 * concentration). The whole canvas refreshes together so the widgets
 * and the insights stay in lockstep.
 *
 *   • Default mode: AI (when a model is set).
 *   • Toggle: switches into Manual mode for ad-hoc composition.
 *   • Customize: forks the AI draft into Manual mode so the user can
 *     refine it without losing the auto-built starting point.
 *
 * The shared grid / edit / filter / persistence behaviour comes from
 * <DashboardCanvas>. This file orchestrates the AI bits and hands the
 * canvas the right widget set + above-grid panel.
 */
export const InsightsView: React.FC<InsightsViewProps> = ({ definition, token }) => {
  const hasModel = !!definition.model
  const [mode, setMode] = useState<Mode>(hasModel ? 'ai' : 'manual')

  // ── AI analysis ─────────────────────────────────────────────
  const [analysis, setAnalysis] = useState<SchemaAnalysis | null>(null)
  const [aiOutput, setAiOutput] = useState<AiDashboardOutput | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (mode !== 'ai' || !hasModel) return
    let cancelled = false
    setAiLoading(true)
    setAiError(null)
    const endpoint = modelToEndpoint(definition.model)
    fetch(`/api/v1/${endpoint}/schema`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => {
        if (!r.ok) throw new Error(`Schema fetch failed (${r.status})`)
        return r.json() as Promise<SchemaResponse>
      })
      .then(schema => {
        if (cancelled) return
        const an = analyzeSchema(schema)
        setAnalysis(an)
        setAiOutput(buildAiDashboard(an))
      })
      .catch(e => {
        if (!cancelled) setAiError(e?.message || 'Failed to analyse model')
      })
      .finally(() => {
        if (!cancelled) setAiLoading(false)
      })
    return () => { cancelled = true }
  }, [mode, hasModel, definition.model, token, refreshKey])

  // ── Active widget set ────────────────────────────────────────
  // Manual mode tracks its own editable widget array. AI mode hands the
  // canvas the derived `aiOutput.widgets` and DOES NOT pass `setWidgets`
  // — the canvas treats that as read-only, so users can't accidentally
  // edit the AI draft. They flip to manual via "Customize" first.
  const [manualWidgets, setManualWidgets] = useState<DashboardWidgetDefinition[]>(
    () => Array.isArray(definition.widgets) ? definition.widgets : [],
  )

  const isAi = mode === 'ai'
  const widgets: DashboardWidgetDefinition[] = isAi
    ? (aiOutput?.widgets || [])
    : manualWidgets
  const filterDefs = isAi
    ? (aiOutput?.filters || [])
    : (definition.filters || [])
  const cols = (isAi ? aiOutput?.cols : definition.cols) || 12
  const rowHeight = (isAi ? aiOutput?.rowHeight : definition.rowHeight) || 80

  // Insights panel needs the active filter domain too — we mirror the
  // canvas's filter hook so the panel and the widgets share the same
  // applied filters. (The canvas owns its own internal filter state;
  // this is read-only here.)
  const { domain: panelDomain } = useDashboardFilters(filterDefs)

  // "Customize" — copy the AI draft into manual mode so the editor
  // takes over. We retain everything: widgets, layout, sizing.
  const handleAdoptAiAsManual = useCallback(() => {
    if (!aiOutput) return
    setManualWidgets(aiOutput.widgets)
    setMode('manual')
  }, [aiOutput])

  const handleRefresh = useCallback(() => {
    setRefreshKey(k => k + 1)
  }, [])

  // ── Slots ────────────────────────────────────────────────────

  const modeToggle = hasModel ? (
    <div className="inline-flex items-center rounded-lg border bg-muted/30 p-0.5">
      <button
        type="button"
        onClick={() => setMode('manual')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
          mode === 'manual' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <LayoutDashboard className="h-3.5 w-3.5" />
        Manual
      </button>
      <button
        type="button"
        onClick={() => setMode('ai')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
          mode === 'ai' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <Sparkles className="h-3.5 w-3.5" />
        AI
      </button>
    </div>
  ) : null

  const customizeButton = isAi && aiOutput && definition.readonly !== true ? (
    <Button
      variant="outline"
      size="sm"
      onClick={handleAdoptAiAsManual}
      title="Copy the AI draft into a manual dashboard so you can edit it"
    >
      <Edit3 className="h-4 w-4 me-1.5" />
      Customize
    </Button>
  ) : null

  // Above-grid panel: in AI mode show insights + transient loading /
  // error banners. In manual mode this slot stays empty.
  const aboveGrid = useMemo(() => {
    if (!isAi) return null
    return (
      <div className="space-y-3">
        {aiError && (
          <EmptyState type="error" title="Could not analyse model" description={aiError} />
        )}
        {aiLoading && !aiOutput && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 animate-pulse" />
            Analysing {definition.model} schema and gathering insights…
          </div>
        )}
        {analysis && (
          <AiInsightsPanel
            analysis={analysis}
            domain={panelDomain}
            token={token}
            refreshKey={refreshKey}
          />
        )}
      </div>
    )
  }, [isAi, analysis, aiError, aiLoading, aiOutput, panelDomain, token, refreshKey, definition.model])

  // Empty state when no model is bound — the AI surface really needs
  // a model to do anything useful, so we explain that directly rather
  // than dropping the user into a confusing blank canvas.
  if (!hasModel) {
    return (
      <EmptyState
        type="error"
        icon={<Sparkles />}
        title="Insights need a model"
        description="Set a `model` on this view definition so AI can introspect its schema and build a starter dashboard."
      />
    )
  }

  return (
    <DashboardCanvas
      // AI-mode draft has no persistent id — manual edits do.
      canvasId={isAi ? null : (definition.id || null)}
      token={token}
      widgets={widgets}
      // Only let the canvas mutate widgets in manual mode. The AI draft
      // is derived state; users fork it via "Customize" first.
      setWidgets={isAi ? undefined : setManualWidgets}
      filterDefs={filterDefs}
      cols={cols}
      rowHeight={rowHeight}
      refreshInterval={definition.refreshInterval}
      readonly={definition.readonly === true}
      defaultModel={definition.model}
      // AI mode uses its own layout; manual mode uses
      // definition.layout / localStorage via the canvas.
      initialLayoutOverride={isAi ? (aiOutput?.layout || null) : null}
      toolbarStart={modeToggle}
      toolbarExtra={customizeButton}
      aboveGrid={aboveGrid}
      externalRefreshKey={refreshKey}
      onRefresh={handleRefresh}
      emptyTitle={isAi ? 'Empty insights view' : 'Empty dashboard'}
      emptyDescription={isAi
        ? 'Waiting for the AI analyser — try refreshing in a moment.'
        : 'Click the edit button to add widgets.'}
    />
  )
}
