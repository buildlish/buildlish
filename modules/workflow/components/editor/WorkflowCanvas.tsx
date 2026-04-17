import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  addEdge,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  type OnConnect,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { TriggerNode } from './nodes/TriggerNode'
import { LogicNode } from './nodes/LogicNode'
import { ActionNode } from './nodes/ActionNode'
import { DataNode } from './nodes/DataNode'
import { WorkflowToolbar } from './WorkflowToolbar'
import { NodePalette } from './NodePalette'
import { NodeConfigPanel } from './NodeConfigPanel'
import { toast } from 'sonner'

// Map each node type to its visual category
const NODE_CATEGORY: Record<string, string> = {
  manual_trigger: 'trigger', schedule_trigger: 'trigger', webhook_trigger: 'trigger',
  model_event_trigger: 'trigger', mcp_tool_trigger: 'trigger',
  if: 'logic', switch: 'logic', filter: 'logic', loop: 'logic',
  merge: 'logic', wait: 'logic', stop_error: 'logic',
  http_request: 'action', code: 'action', model_crud: 'action',
  send_email: 'action', queue_job: 'action', call_workflow: 'action', ai_agent: 'action',
  set_fields: 'data', aggregate: 'data', sort: 'data', remove_duplicates: 'data',
}

const nodeTypes: NodeTypes = {
  trigger: TriggerNode,
  logic: LogicNode,
  action: ActionNode,
  data: DataNode,
}

interface WorkflowCanvasProps {
  token: string
  workflowId?: string
  workflowCode?: string
  initialNodes?: any[]
  initialEdges?: any[]
  workflowName?: string
  workflowStatus?: string
  onSave?: (nodes: Node[], edges: Edge[]) => void
}

export function WorkflowCanvas({
  token,
  workflowId,
  initialNodes = [],
  initialEdges = [],
  workflowName = 'New Workflow',
  workflowStatus = 'draft',
  onSave,
}: WorkflowCanvasProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null)

  // Convert workflow nodes to React Flow nodes
  const rfInitialNodes: Node[] = useMemo(() =>
    initialNodes.map(n => ({
      id: n.id,
      type: NODE_CATEGORY[n.type] || 'action',
      position: n.position || { x: 0, y: 0 },
      data: {
        label: n.name || n.type,
        nodeType: n.type,
        parameters: n.parameters || {},
        settings: n.settings || {},
      },
    })),
    []
  )

  const rfInitialEdges: Edge[] = useMemo(() =>
    initialEdges.map(e => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle || null,
      target: e.target,
      targetHandle: e.targetHandle || null,
      animated: true,
      style: { stroke: '#6366f1', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
    })),
    []
  )

  const [nodes, setNodes, onNodesChange] = useNodesState(rfInitialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(rfInitialEdges)
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(true)
  const [configOpen, setConfigOpen] = useState(false)

  const onConnect: OnConnect = useCallback(
    (connection: Connection) => {
      setEdges(eds => addEdge({
        ...connection,
        animated: true,
        style: { stroke: '#6366f1', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
      }, eds))
    },
    [setEdges]
  )

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNode(node)
    setConfigOpen(true)
  }, [])

  const onPaneClick = useCallback(() => {
    setSelectedNode(null)
    setConfigOpen(false)
  }, [])

  // Drop handler for palette drag-and-drop
  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()

      const type = event.dataTransfer.getData('application/workflow-node-type')
      const name = event.dataTransfer.getData('application/workflow-node-name')
      if (!type) return

      const bounds = reactFlowWrapper.current?.getBoundingClientRect()
      if (!bounds) return

      const position = {
        x: event.clientX - bounds.left - 80,
        y: event.clientY - bounds.top - 25,
      }

      const newNode: Node = {
        id: `${type}_${Date.now()}`,
        type: NODE_CATEGORY[type] || 'action',
        position,
        data: {
          label: name || type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          nodeType: type,
          parameters: {},
          settings: {},
        },
      }

      setNodes(nds => [...nds, newNode])
    },
    [setNodes]
  )

  const handleSave = useCallback(async () => {
    // Convert React Flow nodes back to workflow format
    const workflowNodes = nodes.map(n => ({
      id: n.id,
      type: n.data.nodeType,
      name: n.data.label,
      position: n.position,
      parameters: n.data.parameters || {},
      settings: n.data.settings || {},
    }))

    const workflowEdges = edges.map(e => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle || undefined,
      target: e.target,
      targetHandle: e.targetHandle || undefined,
    }))

    if (onSave) {
      onSave(nodes, edges)
    }

    if (workflowId) {
      try {
        const res = await fetch(`/api/v1/workflow_workflows/${workflowId}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ nodes: workflowNodes, edges: workflowEdges }),
        })
        if (res.ok) toast.success('Workflow saved')
        else toast.error('Failed to save')
      } catch {
        toast.error('Failed to save workflow')
      }
    }
  }, [nodes, edges, workflowId, token, onSave])

  const handleExecute = useCallback(async () => {
    if (!workflowId) { toast.error('Save workflow first'); return }
    try {
      const res = await fetch(`/api/v1/workflow_workflows/action/execute`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [workflowId] }),
      })
      const data = await res.json()
      if (data.success) toast.success('Execution started')
      else toast.error(data.error || 'Failed')
    } catch {
      toast.error('Execution failed')
    }
  }, [workflowId, token])

  const handleDeleteSelected = useCallback(() => {
    setNodes(nds => nds.filter(n => !n.selected))
    setEdges(eds => eds.filter(e => !e.selected))
    setSelectedNode(null)
    setConfigOpen(false)
  }, [setNodes, setEdges])

  const handleNodeConfigChange = useCallback((nodeId: string, data: any) => {
    setNodes(nds => nds.map(n =>
      n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n
    ))
  }, [setNodes])

  return (
    <div className="flex h-full w-full bg-background" ref={reactFlowWrapper}>
      {/* Node Palette Sidebar */}
      {paletteOpen && (
        <NodePalette
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {/* Canvas */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          fitView
          snapToGrid
          snapGrid={[20, 20]}
          deleteKeyCode="Backspace"
          colorMode="dark"
          defaultEdgeOptions={{
            animated: true,
            style: { stroke: '#6366f1', strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
          }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#374151" />
          <Controls showInteractive={false} />
          <MiniMap
            nodeColor={(node) => {
              switch (node.type) {
                case 'trigger': return '#8b5cf6'
                case 'logic': return '#f59e0b'
                case 'action': return '#3b82f6'
                case 'data': return '#10b981'
                default: return '#6b7280'
              }
            }}
            maskColor="rgba(0,0,0,0.7)"
            style={{ background: '#1f2937' }}
          />
          <Panel position="top-center">
            <WorkflowToolbar
              name={workflowName}
              status={workflowStatus}
              onSave={handleSave}
              onExecute={handleExecute}
              onDelete={handleDeleteSelected}
              onTogglePalette={() => setPaletteOpen(p => !p)}
              paletteOpen={paletteOpen}
            />
          </Panel>
        </ReactFlow>
      </div>

      {/* Node Config Panel */}
      {configOpen && selectedNode && (
        <NodeConfigPanel
          node={selectedNode}
          onClose={() => setConfigOpen(false)}
          onChange={(data) => handleNodeConfigChange(selectedNode.id, data)}
        />
      )}
    </div>
  )
}
