import React, { useState, useEffect } from 'react'
import { DashboardFilters } from './DashboardFilters'
import { WidgetContainer } from './widgets/WidgetContainer'
import { useDashboardFilters } from './hooks/useDashboardFilters'
import type { DashboardWidgetDefinition, DashboardFilterDefinition } from '@/types/view.types'

interface DashboardViewProps {
  definition: any
  token: string
}

export const DashboardView: React.FC<DashboardViewProps> = ({ definition, token }) => {
  const widgets: DashboardWidgetDefinition[] = definition.widgets || []
  const filterDefs: DashboardFilterDefinition[] = definition.filters || []

  const { filters, setFilter, domain } = useDashboardFilters(filterDefs)

  // Auto-refresh
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => {
    const interval = definition.refreshInterval
    if (!interval || interval <= 0) return
    const timer = setInterval(() => setRefreshKey(k => k + 1), interval * 1000)
    return () => clearInterval(timer)
  }, [definition.refreshInterval])

  return (
    <div className="space-y-4">
      {filterDefs.length > 0 && (
        <DashboardFilters
          filters={filterDefs}
          values={filters}
          onChange={setFilter}
        />
      )}

      <div className="grid grid-cols-12 gap-4 auto-rows-[180px]">
        {widgets.map(widget => {
          const colspan = widget.colspan || 6
          const rowspan = widget.rowspan || (widget.type === 'list' ? 2 : 1)

          return (
            <div
              key={widget.id}
              className="min-w-0"
              style={{
                gridColumn: `span ${Math.min(colspan, 12)}`,
                gridRow: `span ${rowspan}`,
              }}
            >
              <WidgetContainer
                widget={widget}
                globalDomain={domain}
                token={token}
                refreshKey={refreshKey}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
