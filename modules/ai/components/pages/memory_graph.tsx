/**
 * MemoryGraph viewer — Obsidian-style local graph for the AI memory
 * store.
 *
 * Why a hand-rolled SVG instead of pulling react-flow or d3:
 *
 *   - one fewer dep in the dev module
 *   - Buildlish ships its UI as a single bundle; lightweight wins
 *   - the layout we want (radial, focal-centred, 1–3 hops) is small
 *     enough that a 50-line force step beats configuring a library
 *
 * Layout strategy:
 *
 *   1. Seed: focal node at the centre, neighbours scattered on a
 *      circle around it (deterministic so the graph doesn't jump
 *      between renders).
 *   2. Relax: 60 iterations of a simple force model — repulsion
 *      between every pair, attraction along every edge. Gives an
 *      organic spread without a full physics simulation.
 *   3. Render: SVG circles + lines, node colour keyed on `kind`,
 *      edge thickness keyed on `weight`.
 *
 * Backlinks panel below the canvas mirrors Obsidian's "Linked
 * mentions" — the list of memories that point AT the focal node.
 *
 * Drop this file in any page route to mount the viewer:
 *
 *   <MemoryGraphView focalKind="record" focalRef="companies:abc-123" />
 */
import { useEffect, useState, useMemo, type ReactElement } from 'react'

interface GraphNode {
  key: string
  kind: 'memory' | 'record' | 'tag' | 'agent'
  label: string
  meta?: Record<string, any>
}
interface GraphEdge {
  from: string
  to: string
  relation: string
  weight: number
  source?: string
}
interface SubGraph {
  focal: string
  nodes: GraphNode[]
  edges: GraphEdge[]
}

interface Props {
  focalKind: 'memory' | 'record' | 'tag' | 'agent'
  focalRef: string
  hops?: number
  width?: number
  height?: number
}

const KIND_COLOR: Record<GraphNode['kind'], string> = {
  memory: '#6366f1',  // indigo — knowledge
  record: '#0ea5e9',  // sky    — domain data
  tag:    '#f59e0b',  // amber  — topical
  agent:  '#10b981',  // emerald — actor
}

export default function MemoryGraphView(props: Props): ReactElement {
  const { focalKind, focalRef, hops = 1, width = 720, height = 480 } = props
  const [graph, setGraph] = useState<SubGraph | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [focusedKey, setFocusedKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    const url = `/api/ai/graph?focalKind=${encodeURIComponent(focalKind)}&focalRef=${encodeURIComponent(focalRef)}&hops=${hops}`
    fetch(url)
      .then(r => r.json())
      .then(json => {
        if (cancelled) return
        if (json?.ok) {
          setGraph(json.data)
        } else {
          setError(json?.error || 'graph fetch failed')
        }
      })
      .catch(e => { if (!cancelled) setError(e?.message || String(e)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [focalKind, focalRef, hops])

  const positions = useMemo(() => {
    if (!graph) return new Map<string, { x: number; y: number }>()
    return layoutGraph(graph, width, height)
  }, [graph, width, height])

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading graph…</div>
  if (error) return <div className="p-6 text-sm text-destructive">Graph error: {error}</div>
  if (!graph || graph.nodes.length === 0) {
    return <div className="p-6 text-sm text-muted-foreground">No memories in the graph around this focal point yet.</div>
  }

  const focalKey = graph.focal
  const backlinks = graph.edges.filter(e => e.to === focalKey)

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <Legend kind="memory" />
        <Legend kind="record" />
        <Legend kind="tag" />
        <Legend kind="agent" />
        <span className="ml-auto">{graph.nodes.length} nodes · {graph.edges.length} edges</span>
      </div>

      <div className="rounded-lg border bg-card overflow-hidden">
        <svg width={width} height={height} role="img" aria-label="Memory graph">
          {graph.edges.map((e, i) => {
            const a = positions.get(e.from)
            const b = positions.get(e.to)
            if (!a || !b) return null
            const strokeWidth = Math.max(0.5, Math.min(3, e.weight))
            return (
              <line
                key={i}
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={focusedKey && (e.from === focusedKey || e.to === focusedKey) ? '#1f2937' : '#cbd5e1'}
                strokeWidth={strokeWidth}
                strokeOpacity={focusedKey ? (e.from === focusedKey || e.to === focusedKey ? 1 : 0.25) : 0.7}
              >
                <title>{`${e.relation}${e.source ? ` · ${e.source}` : ''}`}</title>
              </line>
            )
          })}
          {graph.nodes.map(n => {
            const p = positions.get(n.key)
            if (!p) return null
            const isFocal = n.key === focalKey
            const r = isFocal ? 14 : 9
            return (
              <g
                key={n.key}
                transform={`translate(${p.x}, ${p.y})`}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setFocusedKey(n.key)}
                onMouseLeave={() => setFocusedKey(null)}
              >
                <circle
                  r={r}
                  fill={KIND_COLOR[n.kind]}
                  stroke={isFocal ? '#1f2937' : '#fff'}
                  strokeWidth={isFocal ? 2 : 1.5}
                  opacity={focusedKey && focusedKey !== n.key && !isFocal ? 0.4 : 1}
                />
                <text
                  y={r + 12}
                  textAnchor="middle"
                  fontSize={isFocal ? 12 : 10}
                  fill="#0f172a"
                  pointerEvents="none"
                >
                  {truncate(n.label, isFocal ? 28 : 18)}
                </text>
                <title>{`${n.kind}: ${n.label}`}</title>
              </g>
            )
          })}
        </svg>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-2">Linked mentions ({backlinks.length})</h3>
        {backlinks.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nothing points at this node yet.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {backlinks.map((e, i) => {
              const fromNode = graph.nodes.find(n => n.key === e.from)
              return (
                <li key={i} className="flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full" style={{ background: fromNode ? KIND_COLOR[fromNode.kind] : '#94a3b8' }} />
                  <span className="text-muted-foreground text-xs">{e.relation}</span>
                  <span className="truncate">{fromNode?.label || e.from}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function Legend({ kind }: { kind: GraphNode['kind'] }): ReactElement {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: KIND_COLOR[kind] }} />
      {kind}
    </span>
  )
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + '…'
}

/**
 * Simple radial-seed + force-relaxation layout. Deterministic — same
 * graph always produces the same picture, so the view doesn't shake
 * between re-renders.
 */
function layoutGraph(graph: SubGraph, width: number, height: number): Map<string, { x: number; y: number }> {
  const cx = width / 2
  const cy = height / 2
  const radius = Math.min(width, height) / 2 - 40

  const positions = new Map<string, { x: number; y: number }>()
  const indexed = graph.nodes.map((n, i) => ({ ...n, i }))
  const focal = indexed.find(n => n.key === graph.focal) || indexed[0]
  if (!focal) return positions
  positions.set(focal.key, { x: cx, y: cy })

  const others = indexed.filter(n => n.key !== focal.key)
  const step = (Math.PI * 2) / Math.max(1, others.length)
  for (let i = 0; i < others.length; i++) {
    const angle = i * step
    const node = others[i]
    if (!node) continue
    positions.set(node.key, {
      x: cx + Math.cos(angle) * radius * 0.6,
      y: cy + Math.sin(angle) * radius * 0.6,
    })
  }

  // 60-iteration relaxation. Repulsion between all pairs, attraction
  // along edges. The focal node is pinned at the centre.
  const REPULSION = 800
  const ATTRACTION = 0.04
  const ITERATIONS = 60

  const edges = graph.edges.filter(e => positions.has(e.from) && positions.has(e.to))

  for (let iter = 0; iter < ITERATIONS; iter++) {
    const forces = new Map<string, { fx: number; fy: number }>()
    for (const n of indexed) forces.set(n.key, { fx: 0, fy: 0 })

    // Repulsion
    for (let i = 0; i < indexed.length; i++) {
      const a = indexed[i]
      if (!a) continue
      const pa = positions.get(a.key)
      if (!pa) continue
      for (let j = i + 1; j < indexed.length; j++) {
        const b = indexed[j]
        if (!b) continue
        const pb = positions.get(b.key)
        if (!pb) continue
        const dx = pa.x - pb.x
        const dy = pa.y - pb.y
        const d2 = dx * dx + dy * dy + 0.01
        const f = REPULSION / d2
        const fx = (dx / Math.sqrt(d2)) * f
        const fy = (dy / Math.sqrt(d2)) * f
        const fa = forces.get(a.key)
        const fb = forces.get(b.key)
        if (fa) { fa.fx += fx; fa.fy += fy }
        if (fb) { fb.fx -= fx; fb.fy -= fy }
      }
    }

    // Attraction along edges
    for (const e of edges) {
      const pa = positions.get(e.from)
      const pb = positions.get(e.to)
      if (!pa || !pb) continue
      const dx = pb.x - pa.x
      const dy = pb.y - pa.y
      const fx = dx * ATTRACTION
      const fy = dy * ATTRACTION
      const fa = forces.get(e.from)
      const fb = forces.get(e.to)
      if (fa) { fa.fx += fx; fa.fy += fy }
      if (fb) { fb.fx -= fx; fb.fy -= fy }
    }

    // Apply forces, pin focal
    for (const n of indexed) {
      if (n.key === focal.key) continue
      const p = positions.get(n.key)
      const f = forces.get(n.key)
      if (!p || !f) continue
      p.x += Math.max(-15, Math.min(15, f.fx))
      p.y += Math.max(-15, Math.min(15, f.fy))
      // Keep inside the canvas with a margin.
      p.x = Math.max(40, Math.min(width - 40, p.x))
      p.y = Math.max(40, Math.min(height - 40, p.y))
    }
  }

  return positions
}
