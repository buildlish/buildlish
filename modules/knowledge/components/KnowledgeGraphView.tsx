'use client'

import React from 'react'

/**
 * KnowledgeGraphView — Obsidian-style 2D force-directed graph.
 *
 * SVG-rendered, no external dep. A small fixed-step Verlet-ish
 * simulation runs in requestAnimationFrame: each node has a
 * position + velocity, edges are springs, and a soft repulsion
 * keeps clusters from collapsing.
 *
 * Interactions:
 *   • Drag a node to pin it
 *   • Click a node → onNodeFocus(id)
 *   • Scroll to zoom, drag empty space to pan
 *   • Color = node type, size = composite score
 *
 * Deliberately minimal — for ~500 nodes this stays smooth. Beyond
 * that we'd swap to canvas; for now SVG keeps each node clickable
 * and accessible without extra event plumbing.
 */
interface NodeIn {
  id: string
  type: string
  key: string
  title?: string | null
  summary?: string | null
  score?: number
}

interface EdgeIn {
  fromNodeId: string
  toNodeId: string
  edgeType: string
}

interface InternalNode extends NodeIn {
  x: number; y: number; vx: number; vy: number; pinned: boolean
  /** Whether this node was supplied as focal — gets a halo. */
  focal: boolean
}

interface Props {
  nodes: NodeIn[]
  edges: EdgeIn[]
  focalIds?: string[]
  width?: number
  height?: number
  onNodeFocus?: (id: string, type: string, key: string) => void
}

const TYPE_COLOR: Record<string, string> = {
  workspace: '#94A3B8',
  module:    '#7C3AED',
  model:     '#6366F1',
  field:     '#0EA5E9',
  relation:  '#10B981',
  skill:     '#F59E0B',
  entry:     '#EC4899',
  strategy:  '#EF4444',
  playbook:  '#F97316',
  report:    '#A855F7',
  tag:       '#64748B',
  collection:'#0891B2',
}

export const KnowledgeGraphView: React.FC<Props> = ({
  nodes, edges, focalIds, width = 800, height = 600, onNodeFocus,
}) => {
  const svgRef = React.useRef<SVGSVGElement>(null)
  const [scale, setScale] = React.useState(1)
  const [translate, setTranslate] = React.useState({ x: 0, y: 0 })
  const [internal, setInternal] = React.useState<InternalNode[]>([])
  const [dragging, setDragging] = React.useState<{ id: string | 'pan'; startX: number; startY: number; origX: number; origY: number } | null>(null)

  // Initialise positions in a circle around the centre when the
  // node list changes — keeps the simulation from spawning all
  // nodes at (0,0) and exploding on tick 1.
  React.useEffect(() => {
    const focal = new Set(focalIds ?? [])
    const cx = width / 2
    const cy = height / 2
    setInternal((prev) => {
      const prevMap = new Map(prev.map((p) => [p.id, p]))
      return nodes.map((n, i) => {
        const existing = prevMap.get(n.id)
        if (existing) return { ...existing, ...n, focal: focal.has(n.id) }
        const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2
        const r = focal.has(n.id) ? 0 : 200 + Math.random() * 50
        return {
          ...n,
          x: cx + Math.cos(angle) * r,
          y: cy + Math.sin(angle) * r,
          vx: 0, vy: 0, pinned: false,
          focal: focal.has(n.id),
        }
      })
    })
  }, [nodes, focalIds, width, height])

  // Physics loop — 60 fps, runs until kinetic energy is low.
  React.useEffect(() => {
    if (internal.length === 0) return
    let raf = 0
    let frameCount = 0
    const tick = () => {
      setInternal((cur) => stepSimulation(cur, edges, width, height))
      frameCount++
      // Run for ~600 frames then cool — saves CPU once graph is
      // settled. Re-warms on drag/data change.
      if (frameCount < 600) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edges, width, height, nodes.length])

  // Build an id → node map for edge endpoint lookup during render.
  const byId = React.useMemo(() => {
    const m = new Map<string, InternalNode>()
    for (const n of internal) m.set(n.id, n)
    return m
  }, [internal])

  const handlePointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement
    const nodeId = target.getAttribute('data-node-id')
    if (nodeId) {
      const n = byId.get(nodeId)
      if (n) {
        setDragging({ id: nodeId, startX: e.clientX, startY: e.clientY, origX: n.x, origY: n.y })
      }
    } else {
      setDragging({ id: 'pan', startX: e.clientX, startY: e.clientY, origX: translate.x, origY: translate.y })
    }
  }
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    const dx = (e.clientX - dragging.startX) / scale
    const dy = (e.clientY - dragging.startY) / scale
    if (dragging.id === 'pan') {
      setTranslate({ x: dragging.origX + dx * scale, y: dragging.origY + dy * scale })
    } else {
      setInternal((cur) => cur.map((n) =>
        n.id === dragging.id ? { ...n, x: dragging.origX + dx, y: dragging.origY + dy, pinned: true, vx: 0, vy: 0 } : n,
      ))
    }
  }
  const handlePointerUp = () => setDragging(null)

  const handleWheel = (e: React.WheelEvent) => {
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    setScale((s) => Math.max(0.2, Math.min(3, s * delta)))
  }

  const handleNodeClick = (n: InternalNode) => {
    onNodeFocus?.(n.id, n.type, n.key)
  }

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
      className="select-none touch-none bg-foreground/[0.015] rounded-lg"
      style={{ cursor: dragging?.id === 'pan' ? 'grabbing' : 'default' }}
    >
      <g transform={`translate(${translate.x},${translate.y}) scale(${scale})`}>
        {/* Edges first so they sit under nodes. */}
        {edges.map((e, i) => {
          const a = byId.get(e.fromNodeId)
          const b = byId.get(e.toNodeId)
          if (!a || !b) return null
          const stroke = e.edgeType === 'wiki_link' ? '#64748B'
                       : e.edgeType === 'attached_to' ? '#10B981'
                       : e.edgeType === 'derived_from' ? '#F59E0B'
                       : e.edgeType === 'child_of' ? 'rgba(100,116,139,0.35)'
                       : 'rgba(148,163,184,0.5)'
          return (
            <line
              key={i}
              x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={stroke}
              strokeWidth={e.edgeType === 'attached_to' ? 1.4 : 1}
              opacity={0.7}
            />
          )
        })}

        {/* Nodes */}
        {internal.map((n) => {
          const r = 4 + (n.score ?? 0) * 8
          const color = TYPE_COLOR[n.type] ?? '#94A3B8'
          return (
            <g
              key={n.id}
              transform={`translate(${n.x},${n.y})`}
              onClick={() => handleNodeClick(n)}
              style={{ cursor: 'pointer' }}
            >
              {n.focal && (
                <circle r={r + 5} fill="none" stroke={color} strokeWidth={1.2} opacity={0.4} />
              )}
              <circle
                data-node-id={n.id}
                r={r}
                fill={color}
                stroke="white"
                strokeWidth={1}
              />
              {scale > 0.7 && (
                <text
                  x={r + 4}
                  y={3}
                  fill="rgba(15,23,42,0.85)"
                  fontSize={11}
                  style={{ pointerEvents: 'none' }}
                >
                  {(n.title || n.key).slice(0, 30)}
                </text>
              )}
            </g>
          )
        })}
      </g>
    </svg>
  )
}

// ── Force-directed simulation ────────────────────────────────────

/**
 * One step of the physics simulation.
 *
 *   • Repulsion: all pairs, inverse-square, cheap to compute under
 *     ~300 nodes which is roughly our cap before switching to
 *     canvas anyway.
 *   • Attraction: linear spring along each edge with rest length
 *     derived from edge type (parent/child = tighter than wiki).
 *   • Centering: gentle pull toward (cx, cy) so disconnected
 *     components don't drift to infinity.
 *   • Damping: 0.85 per frame; pinned nodes lock in place.
 */
function stepSimulation(
  nodes: InternalNode[],
  edges: EdgeIn[],
  width: number,
  height: number,
): InternalNode[] {
  const cx = width / 2
  const cy = height / 2
  const next: InternalNode[] = nodes.map((n) => ({ ...n }))
  const byId = new Map(next.map((n) => [n.id, n]))

  // Repulsion.
  for (let i = 0; i < next.length; i++) {
    for (let j = i + 1; j < next.length; j++) {
      const a = next[i]
      const b = next[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distSq = dx * dx + dy * dy + 0.01
      const force = 1500 / distSq
      const dist = Math.sqrt(distSq)
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force
      if (!a.pinned) { a.vx -= fx; a.vy -= fy }
      if (!b.pinned) { b.vx += fx; b.vy += fy }
    }
  }

  // Spring attraction.
  for (const e of edges) {
    const a = byId.get(e.fromNodeId)
    const b = byId.get(e.toNodeId)
    if (!a || !b) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dist = Math.sqrt(dx * dx + dy * dy) || 1
    const rest = e.edgeType === 'child_of' ? 60 : e.edgeType === 'attached_to' ? 90 : 110
    const force = (dist - rest) * 0.02
    const fx = (dx / dist) * force
    const fy = (dy / dist) * force
    if (!a.pinned) { a.vx += fx; a.vy += fy }
    if (!b.pinned) { b.vx -= fx; b.vy -= fy }
  }

  // Centering + integration.
  for (const n of next) {
    if (n.pinned) continue
    n.vx += (cx - n.x) * 0.003
    n.vy += (cy - n.y) * 0.003
    n.vx *= 0.85
    n.vy *= 0.85
    n.x += n.vx
    n.y += n.vy
  }
  return next
}
