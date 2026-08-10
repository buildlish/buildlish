import type React from 'react'
import type { CustomWidget } from '@/types/view.types'
import type { Domain } from '@/lib/domain'

/**
 * Custom dashboard widget registry — the unbounded escape hatch.
 *
 * Modules can register their own React components and reference them
 * from any dashboard definition by setting `type: "custom"` and
 * `component: "<registered-key>"`. The registered component receives
 * the widget definition, the resolved domain, the auth token, and a
 * `refreshKey` it can use as an effect dep to refetch on parent ticks.
 *
 * Example:
 *
 *   // in some module's bootstrap
 *   registerDashboardWidget('crm.pipeline_funnel', PipelineFunnel)
 *
 *   // in a dashboard view definition
 *   { id: 'w1', type: 'custom', component: 'crm.pipeline_funnel',
 *     model: 'crm_leads', x: 0, y: 0, w: 6, h: 4, props: { stage: 'won' } }
 */

export interface CustomWidgetProps {
  widget: CustomWidget
  domain: Domain
  token: string
  refreshKey: number
}

export type CustomWidgetComponent = React.ComponentType<CustomWidgetProps>

const registry = new Map<string, CustomWidgetComponent>()

export function registerDashboardWidget(key: string, component: CustomWidgetComponent): void {
  if (registry.has(key)) {
    // eslint-disable-next-line no-console
    console.warn(`[dashboard] Custom widget "${key}" was registered twice — second registration wins.`)
  }
  registry.set(key, component)
}

export function getDashboardWidget(key: string): CustomWidgetComponent | undefined {
  return registry.get(key)
}

export function listDashboardWidgets(): string[] {
  return [...registry.keys()].sort()
}
