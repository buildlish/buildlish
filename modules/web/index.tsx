import React from 'react'
import { ViewRegistry } from './core/ViewRegistry'
import { ListView } from './components/views/list/ListView'
import { FormView } from './components/views/form/FormView'
import { KanbanView } from './components/views/kanban/KanbanView'
import { CalendarView } from './components/views/calendar/CalendarView'

// Register default view components
ViewRegistry.registerDefaultComponent('list', ListView)
ViewRegistry.registerDefaultComponent('form', FormView)
ViewRegistry.registerDefaultComponent('kanban', KanbanView)
ViewRegistry.registerDefaultComponent('calendar', CalendarView)

// Export core functionality
export { ViewRegistry } from './core/ViewRegistry'
export { ViewBuilder, DynamicView } from './core/ViewBuilder'

// Export view types
export * from './types/view.types'

// Export components
export { ListView } from './components/views/list/ListView'
export { FormView } from './components/views/form/FormView'
export { KanbanView } from './components/views/kanban/KanbanView'
export { CalendarView } from './components/views/calendar/CalendarView'

// Main App component for rendering views
export const ViewRenderer: React.FC<{
  model?: string
  viewId?: string
  type?: string
  data?: any[]
  onAction?: (action: string, data: any) => void
}> = ({ model, viewId, type = 'list', data, onAction }) => {
  if (viewId) {
    const view = ViewRegistry.getView(viewId)
    if (!view) {
      return <div>View not found: {viewId}</div>
    }

    const Component = view.component
    return <Component view={view.definition} data={data} />
  }

  if (model) {
    const views = ViewRegistry.getViewsByModel(model)
    const view = views.find(v => v.definition.type === type) || views[0]

    if (!view) {
      return <div>No view found for model: {model}</div>
    }

    const Component = view.component
    return <Component view={view.definition} data={data} />
  }

  return <div>Please specify either viewId or model</div>
}

// Initialize the module
export const WebModule = {
  name: '@buildlish/module-web',
  version: '1.0.0',

  initialize() {
    console.log('Web module initialized')
    console.log(`Registered ${ViewRegistry.getAllViews().length} views`)
  },

  registerView(view: any, component?: React.ComponentType) {
    ViewRegistry.registerView(view, component)
  },

  getView(id: string) {
    return ViewRegistry.getView(id)
  },

  getViewsByModel(model: string) {
    return ViewRegistry.getViewsByModel(model)
  }
}

// Auto-initialize
WebModule.initialize()