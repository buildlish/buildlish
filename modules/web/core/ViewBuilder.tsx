import React, { useMemo } from 'react'
import { ViewDefinition, ViewProps } from '../types/view.types'
import { ViewRegistry } from './ViewRegistry'

interface ViewBuilderProps extends ViewProps {
  viewId?: string
  view?: ViewDefinition
}

export const ViewBuilder: React.FC<ViewBuilderProps> = ({
  viewId,
  view: propView,
  ...props
}) => {
  const view = useMemo(() => {
    if (propView) return propView

    if (viewId) {
      const registeredView = ViewRegistry.getView(viewId)
      if (registeredView) {
        return registeredView.definition
      }
    }

    throw new Error('Either viewId or view prop must be provided')
  }, [viewId, propView])

  const Component = useMemo(() => {
    if (viewId) {
      const registeredView = ViewRegistry.getView(viewId)
      if (registeredView) {
        return registeredView.component
      }
    }

    return ViewRegistry.getComponent(view.type)
  }, [viewId, view.type])

  if (!Component) {
    return (
      <div className="p-4 bg-red-50 text-red-600 rounded">
        No component found for view type: {view.type}
      </div>
    )
  }

  return <Component view={view} {...props} />
}

export const DynamicView: React.FC<{
  model: string
  type?: string
  viewProps?: ViewProps
}> = ({ model, type = 'list', viewProps = {} }) => {
  const views = ViewRegistry.getViewsByModel(model)
  const view = views.find(v => v.definition.type === type) || views[0]

  if (!view) {
    return (
      <div className="p-4 bg-yellow-50 text-yellow-600 rounded">
        No view found for model: {model}
      </div>
    )
  }

  return <ViewBuilder view={view.definition} {...viewProps} />
}