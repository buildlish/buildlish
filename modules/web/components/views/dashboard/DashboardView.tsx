import React, { useState } from 'react'
import { DashboardCanvas } from './DashboardCanvas'
import type { DashboardWidgetDefinition } from '@/types/view.types'

interface DashboardViewProps {
  definition: any
  token: string
}

/**
 * DashboardView — the **manual composition** surface.
 *
 * Power BI-style canvas: drag widgets around, resize from corners, save
 * the layout. No AI auto-generation, no mode toggle, no insights panel.
 * For those, use the Insights surface (`view.insights` →
 * `InsightsView`). The two views deliberately stay distinct so the
 * toolbar reads cleanly for each audience.
 *
 * All of the heavy lifting (grid, edit mode, persistence, filters, the
 * Add Widget gallery) lives in DashboardCanvas — this file is the thin
 * binding between a view definition and the canvas.
 */
export const DashboardView: React.FC<DashboardViewProps> = ({ definition, token }) => {
  // Widgets come from the view definition; the user's edits are kept
  // in local state and persisted via the canvas's localStorage hook.
  const [widgets, setWidgets] = useState<DashboardWidgetDefinition[]>(
    () => Array.isArray(definition.widgets) ? definition.widgets : [],
  )

  return (
    <DashboardCanvas
      canvasId={definition.id}
      token={token}
      widgets={widgets}
      setWidgets={setWidgets}
      filterDefs={definition.filters || []}
      cols={definition.cols}
      rowHeight={definition.rowHeight}
      refreshInterval={definition.refreshInterval}
      readonly={definition.readonly === true}
      defaultModel={definition.model}
      emptyTitle="Empty dashboard"
      emptyDescription="Click the edit button to add widgets."
    />
  )
}

// Re-export the registry helpers so external modules can register
// custom dashboard widgets from one place.
export { registerDashboardWidget } from './widgets/customRegistry'
