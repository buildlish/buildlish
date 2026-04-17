import React, { useState, useEffect } from 'react'
import { WorkflowCanvas } from '../editor/WorkflowCanvas'

export const fullPage = true

interface WorkflowEditorProps {
  token: string
  user?: any
}

function WorkflowEditor({ token }: WorkflowEditorProps) {
  const [workflows, setWorkflows] = useState<any[]>([])
  const [selectedWorkflow, setSelectedWorkflow] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    loadWorkflows()
  }, [])

  const loadWorkflows = async () => {
    try {
      const res = await fetch('/api/v1/workflow_workflows?limit=100', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      setWorkflows(data.data || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  const createWorkflow = async () => {
    setCreating(true)
    try {
      const code = `wf_${Date.now()}`
      const res = await fetch('/api/v1/workflow_workflows', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'New Workflow',
          code,
          triggerType: 'manual',
          status: 'draft',
          nodes: [{ id: 'trigger_1', type: 'manual_trigger', name: 'Manual Trigger', position: { x: 300, y: 50 }, parameters: {} }],
          edges: [],
        }),
      })
      const data = await res.json()
      if (data.data) {
        setSelectedWorkflow(data.data)
        setWorkflows(prev => [...prev, data.data])
      }
    } catch {
      // ignore
    } finally {
      setCreating(false)
    }
  }

  // If a workflow is selected, show the canvas
  if (selectedWorkflow) {
    return (
      <div className="h-full flex flex-col">
        <WorkflowCanvas
          token={token}
          workflowId={selectedWorkflow.id}
          workflowName={selectedWorkflow.name}
          workflowStatus={selectedWorkflow.status}
          initialNodes={selectedWorkflow.nodes || []}
          initialEdges={selectedWorkflow.edges || []}
        />
      </div>
    )
  }

  // Otherwise show workflow list
  return (
    <div className="h-full flex flex-col bg-background">
      <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Workflow Editor</h1>
          <p className="text-xs text-gray-400">Build visual automations with drag-and-drop</p>
        </div>
        <button
          onClick={createWorkflow}
          disabled={creating}
          className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm text-white font-medium transition-colors disabled:opacity-50"
        >
          {creating ? 'Creating...' : '+ New Workflow'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="text-center text-gray-400 py-20">Loading workflows...</div>
        ) : workflows.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-gray-400 mb-4">No workflows yet</div>
            <button
              onClick={createWorkflow}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm text-white"
            >
              Create your first workflow
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {workflows.map(wf => (
              <button
                key={wf.id}
                onClick={() => setSelectedWorkflow(wf)}
                className="text-left p-4 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-violet-500/30 transition-all"
              >
                <div className="text-sm font-medium text-white mb-1">{wf.name}</div>
                <div className="text-[11px] text-gray-500 mb-2">{wf.code}</div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                    wf.status === 'active' ? 'bg-emerald-500/10 text-emerald-400' :
                    wf.status === 'draft' ? 'bg-gray-500/10 text-gray-400' :
                    'bg-amber-500/10 text-amber-400'
                  }`}>
                    {wf.status}
                  </span>
                  <span className="text-[10px] text-gray-600">{wf.triggerType?.replace(/_/g, ' ')}</span>
                  {wf.executionCount > 0 && (
                    <span className="text-[10px] text-gray-600">{wf.executionCount} runs</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default WorkflowEditor
