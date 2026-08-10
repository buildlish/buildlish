import React from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  type NodeTypes,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { useViewData } from '../shared/useViewData'
import { cn } from '@/lib/utils'

/**
 * MindmapView — radial node graph driven by a parent_id self-referential
 * relationship. Built on @xyflow/react (already a workspace dep).
 *
 * Definition:
 *   model:        the model to query
 *   parentField:  the column that points at the parent. Defaults
 *                 'parent_id'. Rows with no parent become root nodes.
 *   labelField:   the column rendered as the node's label. Defaults
 *                 'name', then 'title', then 'code', then `id`.
 *   colorField:   optional color column (CSS string) to tint nodes.
 *
 * Layout: radial — root in the centre, children evenly distributed
 * around an arc, depth-N children further out. No drag-to-reposition
 * persistence yet; that ships when we know what the persistence story is
 * (graph layout JSON vs per-node x/y on the model).
 */

interface Props { definition: any; token: string }

const RING_RADIUS = 220
const NODE_W = 200
const NODE_H = 60

interface MindNode extends Node {
  data: {
    label: string
    color?: string
  }
}

function MindmapNode({ data, selected }: { data: { label: string; color?: string }; selected?: boolean }) {
  return (
    <Card
      className={cn(
        'px-3 py-2 text-xs font-medium border-2 shadow-sm transition-colors min-w-[120px] max-w-[200px] text-center',
        selected && 'ring-2 ring-primary',
      )}
      style={{ borderColor: data.color || undefined, background: data.color ? `${data.color}10` : undefined }}
    >
      <Handle type="target" position={Position.Top} className="!w-2 !h-2 !bg-muted-foreground/40 !border-0" />
      <span className="line-clamp-2">{data.label}</span>
      <Handle type="source" position={Position.Bottom} className="!w-2 !h-2 !bg-muted-foreground/40 !border-0" />
    </Card>
  )
}

const nodeTypes: NodeTypes = {
  mindmap: MindmapNode,
}

function radial(rows: any[], parentField: string, labelField: string, colorField?: string) {
  const byId = new Map<string, any>(rows.map((r) => [r.id, r]))
  const children = new Map<string | null, any[]>()
  for (const r of rows) {
    const p = r[parentField] || null
    const k = typeof p === 'object' && p?.id ? p.id : p
    const list = children.get(k) || []
    list.push(r)
    children.set(k, list)
  }
  const roots = children.get(null) || []
  const nodes: MindNode[] = []
  const edges: Edge[] = []

  // BFS — assign concentric ring + angle.
  type Frame = { row: any; depth: number; angle: number; arc: number }
  const queue: Frame[] = roots.map((r, i) => ({
    row: r,
    depth: 0,
    angle: (2 * Math.PI * i) / Math.max(roots.length, 1),
    arc: 2 * Math.PI / Math.max(roots.length, 1),
  }))
  const visited = new Set<string>()

  while (queue.length) {
    const { row, depth, angle, arc } = queue.shift()!
    if (visited.has(row.id)) continue
    visited.add(row.id)
    const r = depth === 0 ? 0 : depth * RING_RADIUS
    const x = Math.cos(angle - Math.PI / 2) * r
    const y = Math.sin(angle - Math.PI / 2) * r
    nodes.push({
      id: row.id,
      type: 'mindmap',
      position: { x: x - NODE_W / 2, y: y - NODE_H / 2 },
      data: {
        label: row[labelField] || row.name || row.title || row.code || row.id,
        color: colorField ? row[colorField] : undefined,
      },
    })

    const kids = children.get(row.id) || []
    const baseAngle = angle - arc / 2
    const childArc = arc / Math.max(kids.length, 1)
    kids.forEach((k, i) => {
      edges.push({
        id: `${row.id}-${k.id}`,
        source: row.id,
        target: k.id,
        type: 'smoothstep',
        style: { stroke: 'currentColor', strokeWidth: 1.5, opacity: 0.4 },
      })
      queue.push({
        row: k,
        depth: depth + 1,
        angle: baseAngle + childArc * (i + 0.5),
        arc: childArc,
      })
    })
  }
  // Stranded nodes (parent_id points to nothing). Lay them out in a
  // bottom strip so they're not lost.
  let stragglerX = -((rows.length - visited.size) * (NODE_W + 20)) / 2
  for (const r of rows) {
    if (visited.has(r.id)) continue
    if (r[parentField] && !byId.has(r[parentField])) {
      nodes.push({
        id: r.id,
        type: 'mindmap',
        position: { x: stragglerX, y: 500 },
        data: { label: r[labelField] || r.id, color: colorField ? r[colorField] : undefined },
      })
      stragglerX += NODE_W + 20
    }
  }
  return { nodes, edges }
}

export const MindmapView: React.FC<Props> = ({ definition, token }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  const parentField = definition?.parentField || 'parent_id'
  const labelField = definition?.labelField || 'name'
  const colorField = definition?.colorField

  const layout = React.useMemo(
    () => radial(rows as any[], parentField, labelField, colorField),
    [rows, parentField, labelField, colorField],
  )

  // Keep the graph state hot — users can drag nodes around for ad-hoc
  // tweaks. We don't persist; reopening the view re-runs the layout.
  const [nodes, , onNodesChange] = useNodesState<MindNode>(layout.nodes)
  const [edges, , onEdgesChange] = useEdgesState<Edge>(layout.edges)

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin me-2" /> Loading…
      </div>
    )
  }
  if (error) {
    return <div className="p-4 text-destructive text-sm">{String(error)}</div>
  }
  if (!rows.length) {
    return <div className="p-4 text-muted-foreground text-sm">No nodes to show.</div>
  }

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={16} size={1} />
        <Controls className="!bg-card !border" />
        <MiniMap pannable zoomable className="!bg-card !border" />
      </ReactFlow>
    </div>
  )
}

export default MindmapView
