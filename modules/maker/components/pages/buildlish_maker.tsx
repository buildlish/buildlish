import React, { useEffect } from 'react'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerSidebar } from '../maker/MakerSidebar'
import { ModelList } from '../maker/ModelList'
import { ModelCreator } from '../maker/ModelCreator'
import { FormDesigner } from '../maker/FormDesigner'
import { ListDesigner } from '../maker/ListDesigner'
import { WorkflowBuilder } from '../maker/WorkflowBuilder'
import { MenuBuilder } from '../maker/MenuBuilder'
import { AutomationBuilder } from '../maker/AutomationBuilder'
import { DashboardDesigner } from '../maker/DashboardDesigner'
import { CustomFieldsPanel } from '../maker/CustomFieldsPanel'
import { ComponentDesigner } from '../maker/ComponentDesigner'

export const fullPage = true

interface BuildlishMakerProps {
  token: string
  user?: any
}

function BuildlishMaker({ token }: BuildlishMakerProps) {
  const activeTab = useMakerStore((s) => s.activeTab)
  const setRegisteredModels = useMakerStore((s) => s.setRegisteredModels)

  useEffect(() => {
    fetchSchemaInfo()
  }, [])

  const fetchSchemaInfo = async () => {
    try {
      const res = await fetch('/api/maker/schema-info', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success && data.data?.models) {
        setRegisteredModels(data.data.models)
      }
    } catch {
      // graceful fallback
    }
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'models':
        return <ModelList token={token} />
      case 'model-editor':
        return <ModelCreator token={token} />
      case 'form-designer':
        return <FormDesigner token={token} />
      case 'list-designer':
        return <ListDesigner token={token} />
      case 'workflow':
        return <WorkflowBuilder token={token} />
      case 'menus':
        return <MenuBuilder token={token} />
      case 'automations':
        return <AutomationBuilder token={token} />
      case 'dashboard':
        return <DashboardDesigner token={token} />
      case 'fields':
        return <CustomFieldsPanel token={token} />
      case 'components':
        return <ComponentDesigner token={token} />
      default:
        return <ModelList token={token} />
    }
  }

  return (
    <div className="flex h-full overflow-hidden bg-background">
      <MakerSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {renderContent()}
      </div>
    </div>
  )
}

export default BuildlishMaker
