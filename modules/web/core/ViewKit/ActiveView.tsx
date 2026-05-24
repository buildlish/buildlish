import React from 'react'
import { useWorkbenchStore } from '@/core/ShellKit'
import { ViewRenderer } from '@/components/views/ViewRenderer'
import { ViewTypeRegistry } from './ViewTypeRegistry'
import { useToken } from '@/core/AppContext'

/**
 * <ActiveView> — primitive that connects a Shell to the View system.
 *
 * Reads `activeSidebarId` + `activeTabId` from `useWorkbenchStore`,
 * maps them to `{ model, viewType }`, and renders the matching view
 * via the existing ViewRenderer.
 *
 * Shells provide the mapping via the `resolveModel` prop — it's the
 * single point where a sidebar entry (e.g. `'project.1'`) becomes a
 * model name + default view type. This keeps ActiveView itself
 * shell-agnostic; ClickUp-style shells map differently from
 * Linear-style shells, and both work with the same primitive.
 *
 *   <ActiveView
 *     resolveModel={(sidebarId) => {
 *       if (sidebarId === 'project.1') return { model: 'projects', viewType: 'list' }
 *       …
 *       return null
 *     }}
 *     fallback={<EmptyState title="Pick a project" />}
 *   />
 *
 * When `activeTabId` is set, it overrides the viewType returned by
 * `resolveModel` — this is the WorkbenchHeader tab click integrating
 * naturally without ActiveView needing to know how tabs work.
 *
 * The fallback renders when no sidebar item is selected OR
 * `resolveModel` returns null. Shells almost always want to provide a
 * real empty-state component here.
 */

export interface ActiveViewResolution {
  model: string
  /** Default view type when no tab is explicitly active. */
  viewType: string
  /** Optional explicit view id. When omitted the renderer picks the
   *  first view of the resolved type. */
  viewId?: string
}

export interface ActiveViewProps {
  /** Map the sidebar id (and optionally rail id) to the view target.
   *  Return null to render the fallback. */
  resolveModel: (
    sidebarId: string | null,
    railId: string | null,
  ) => ActiveViewResolution | null
  /** Rendered when no view target is resolvable. */
  fallback?: React.ReactNode
  /** Optional token override — falls back to AppContext. */
  token?: string
}

export const ActiveView: React.FC<ActiveViewProps> = ({ resolveModel, fallback, token: tokenProp }) => {
  const railId    = useWorkbenchStore((s) => s.activeRailId)
  const sidebarId = useWorkbenchStore((s) => s.activeSidebarId)
  const tabId     = useWorkbenchStore((s) => s.activeTabId)
  const ctxToken  = useToken()
  const token     = tokenProp || ctxToken || ''

  const target = resolveModel(sidebarId, railId)
  if (!target) return <>{fallback}</>

  // If the workbench has an explicit tab selected, that takes priority
  // over the type the sidebar mapping suggested. We also accept canonical
  // ids ('list') AND prefixed ids ('view.list') here for ergonomics.
  const requestedType = tabId || target.viewType
  const canonical = ViewTypeRegistry.get(requestedType)
  const viewType = canonical?.id || requestedType

  return (
    <ViewRenderer
      model={target.model}
      viewType={viewType}
      viewId={target.viewId}
      token={token}
    />
  )
}
