/**
 * WorkflowView — Registered as `view.workflow` in ComponentRegistry.
 *
 * This makes the workflow canvas available as a standard Buildlish view type,
 * just like view.list, view.form, view.kanban, etc.
 *
 * Usage in view definitions:
 *   { type: 'workflow', model: 'Workflow' }
 *
 * Or via menus:
 *   { view_type: 'workflow', model: 'Workflow' }
 */
import React, { useEffect, useState } from 'react'
import { WorkflowCanvas } from '../editor/WorkflowCanvas'

export const key = 'view.workflow'
export const priority = 10

interface WorkflowViewProps {
  token: string
  model?: string
  viewDefinition?: any
  recordId?: string
  formData?: Record<string, any>
  [key: string]: any
}

function WorkflowView({ token, recordId, formData }: WorkflowViewProps) {
  const [workflow, setWorkflow] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (recordId) {
      loadWorkflow(recordId)
    } else {
      setLoading(false)
    }
  }, [recordId])

  const loadWorkflow = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/workflow_workflows/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.data) setWorkflow(data.data)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        Loading workflow...
      </div>
    )
  }

  if (!workflow && !formData) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        No workflow selected
      </div>
    )
  }

  const wf = workflow || formData

  return (
    <div className="h-[calc(100vh-120px)]">
      <WorkflowCanvas
        token={token}
        workflowId={wf.id}
        workflowName={wf.name || 'Workflow'}
        workflowStatus={wf.status || 'draft'}
        initialNodes={wf.nodes || []}
        initialEdges={wf.edges || []}
      />
    </div>
  )
}

export default WorkflowView
