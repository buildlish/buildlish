import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import {
  Plus, Trash2, Save, Upload, Download, Eye, EyeOff,
  GripHorizontal, X, Pencil, ChevronRight, Play,
  CircleDot, Ban, Undo2, Redo2, ZoomIn, ZoomOut, Maximize2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

// ── Types ──────────────────────────────────────────────────────────────────────

export interface WorkflowState {
  label: string
  sequence: number
  color?: string
}

export interface WorkflowTransition {
  from: string | string[]
  to: string
  label?: string
  groups?: string[]
}

export interface WorkflowDefinition {
  field: string
  states: Record<string, WorkflowState>
  transitions: WorkflowTransition[]
}

interface NodePosition {
  x: number
  y: number
}

interface WorkflowDesignerProps {
  token: string
  modelId?: string
  initialWorkflow?: WorkflowDefinition
}

// ── Constants ──────────────────────────────────────────────────────────────────

const NODE_WIDTH = 160
const NODE_HEIGHT = 64
const NODE_RADIUS = 10
const TERMINAL_NAMES = ['cancelled', 'canceled', 'rejected', 'refused', 'closed', 'archived']
const DEFAULT_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899',
  '#06b6d4', '#6366f1', '#14b8a6', '#f97316', '#ef4444',
]
const CANVAS_PADDING = 60
const GRID_SIZE = 20
const MIN_ZOOM = 0.3
const MAX_ZOOM = 2.5

// ── Helpers ────────────────────────────────────────────────────────────────────

function snapToGrid(value: number): number {
  return Math.round(value / GRID_SIZE) * GRID_SIZE
}

function isTerminalState(key: string): boolean {
  return TERMINAL_NAMES.includes(key.toLowerCase())
}

function generateStateKey(label: string, existing: Record<string, WorkflowState>): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'state'
  let key = base
  let i = 2
  while (key in existing) {
    key = `${base}_${i}`
    i++
  }
  return key
}

function getNextSequence(states: Record<string, WorkflowState>): number {
  const seqs = Object.values(states).map((s) => s.sequence)
  return seqs.length > 0 ? Math.max(...seqs) + 10 : 10
}

function getNodeCenter(pos: NodePosition): { cx: number; cy: number } {
  return { cx: pos.x + NODE_WIDTH / 2, cy: pos.y + NODE_HEIGHT / 2 }
}

/** Compute the point on a rectangle border where a line from inside exits toward a target point. */
function rectEdgePoint(
  rect: { x: number; y: number; w: number; h: number },
  targetX: number,
  targetY: number,
): { x: number; y: number } {
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2
  const dx = targetX - cx
  const dy = targetY - cy
  if (dx === 0 && dy === 0) return { x: cx, y: cy }

  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)
  const hw = rect.w / 2
  const hh = rect.h / 2

  let scale: number
  if (absDx * hh > absDy * hw) {
    scale = hw / absDx
  } else {
    scale = hh / absDy
  }

  return { x: cx + dx * scale, y: cy + dy * scale }
}

/** Compute a curved path between two nodes. Handles self-loops and parallel edges. */
function computeEdgePath(
  fromPos: NodePosition,
  toPos: NodePosition,
  offset: number,
): string {
  const fromRect = { x: fromPos.x, y: fromPos.y, w: NODE_WIDTH, h: NODE_HEIGHT }
  const toRect = { x: toPos.x, y: toPos.y, w: NODE_WIDTH, h: NODE_HEIGHT }

  const fromCenter = getNodeCenter(fromPos)
  const toCenter = getNodeCenter(toPos)

  // Self-loop
  if (fromPos.x === toPos.x && fromPos.y === toPos.y) {
    const topY = fromPos.y - 8
    const cx = fromCenter.cx
    return `M ${cx - 20},${topY} C ${cx - 50},${topY - 50} ${cx + 50},${topY - 50} ${cx + 20},${topY}`
  }

  const ep1 = rectEdgePoint(fromRect, toCenter.cx, toCenter.cy)
  const ep2 = rectEdgePoint(toRect, fromCenter.cx, fromCenter.cy)

  // Straight or curved based on offset
  if (offset === 0) {
    const mx = (ep1.x + ep2.x) / 2
    const my = (ep1.y + ep2.y) / 2
    const dx = ep2.x - ep1.x
    const dy = ep2.y - ep1.y
    const len = Math.sqrt(dx * dx + dy * dy) || 1
    // Slight curve so arrows are visible
    const perpX = (-dy / len) * 20
    const perpY = (dx / len) * 20
    return `M ${ep1.x},${ep1.y} Q ${mx + perpX},${my + perpY} ${ep2.x},${ep2.y}`
  }

  const mx = (ep1.x + ep2.x) / 2
  const my = (ep1.y + ep2.y) / 2
  const dx = ep2.x - ep1.x
  const dy = ep2.y - ep1.y
  const len = Math.sqrt(dx * dx + dy * dy) || 1
  const perpX = (-dy / len) * (30 + offset * 20)
  const perpY = (dx / len) * (30 + offset * 20)
  return `M ${ep1.x},${ep1.y} Q ${mx + perpX},${my + perpY} ${ep2.x},${ep2.y}`
}

/** Get the midpoint of a quadratic bezier at t=0.5 for label placement. */
function getPathMidpoint(pathStr: string): { x: number; y: number } {
  const parts = pathStr.replace(/[MQC,]/g, ' ').trim().split(/\s+/).map(Number)
  if (parts.length >= 6) {
    // Quadratic bezier: M x0 y0 Q cx cy x1 y1
    const x0 = parts[0]
    const y0 = parts[1]
    const cx = parts[2]
    const cy = parts[3]
    const x1 = parts[4]
    const y1 = parts[5]
    const t = 0.5
    const mt = 1 - t
    return {
      x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
      y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
    }
  }
  return { x: 0, y: 0 }
}

// ── History ────────────────────────────────────────────────────────────────────

interface HistoryEntry {
  workflow: WorkflowDefinition
  positions: Record<string, NodePosition>
}

function useHistory(initial: HistoryEntry) {
  const [stack, setStack] = useState<HistoryEntry[]>([initial])
  const [index, setIndex] = useState(0)

  const push = useCallback((entry: HistoryEntry) => {
    setStack((prev) => {
      const next = prev.slice(0, index + 1)
      next.push(entry)
      // Cap at 50 entries
      if (next.length > 50) next.shift()
      return next
    })
    setIndex((prev) => Math.min(prev + 1, 50))
  }, [index])

  const undo = useCallback((): HistoryEntry | null => {
    if (index <= 0) return null
    const newIndex = index - 1
    setIndex(newIndex)
    return stack[newIndex]
  }, [index, stack])

  const redo = useCallback((): HistoryEntry | null => {
    if (index >= stack.length - 1) return null
    const newIndex = index + 1
    setIndex(newIndex)
    return stack[newIndex]
  }, [index, stack])

  return { push, undo, redo, canUndo: index > 0, canRedo: index < stack.length - 1 }
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function WorkflowDesigner({ token, modelId, initialWorkflow }: WorkflowDesignerProps) {
  // ── Workflow State ──────────────────────────────────────────────────────────

  const defaultWorkflow: WorkflowDefinition = {
    field: 'status',
    states: {
      draft: { label: 'Draft', sequence: 10, color: '#3b82f6' },
      confirmed: { label: 'Confirmed', sequence: 20, color: '#10b981' },
      done: { label: 'Done', sequence: 30, color: '#8b5cf6' },
      cancelled: { label: 'Cancelled', sequence: 90, color: '#ef4444' },
    },
    transitions: [
      { from: 'draft', to: 'confirmed', label: 'Confirm' },
      { from: 'confirmed', to: 'done', label: 'Complete' },
      { from: ['draft', 'confirmed'], to: 'cancelled', label: 'Cancel' },
    ],
  }

  const [workflow, setWorkflow] = useState<WorkflowDefinition>(initialWorkflow ?? defaultWorkflow)
  const [positions, setPositions] = useState<Record<string, NodePosition>>({})
  const [previewMode, setPreviewMode] = useState(false)
  const [previewState, setPreviewState] = useState<string>('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)

  // Selection state
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [selectedTransition, setSelectedTransition] = useState<number | null>(null)
  const [editingNode, setEditingNode] = useState<string | null>(null)
  const [editingTransition, setEditingTransition] = useState<number | null>(null)

  // Drag state
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })

  // Canvas pan/zoom
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })

  // Transition creation mode
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null)
  const [connectMousePos, setConnectMousePos] = useState<{ x: number; y: number } | null>(null)

  // Import dialog
  const [showImport, setShowImport] = useState(false)
  const [importJson, setImportJson] = useState('')

  // Groups from model
  const [groupOptions, setGroupOptions] = useState<MultiSelectOption[]>([])
  useEffect(() => {
    if (!token) return
    fetch('/api/v1/groups?limit=500&sort=name', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((json) => {
        const rows = json.data ?? json.rows ?? []
        setGroupOptions(rows.map((g: any) => ({ value: g.code ?? g.name, label: g.name })))
      })
      .catch(() => {})
  }, [token])

  // Refs
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── History ─────────────────────────────────────────────────────────────────

  const history = useHistory({ workflow, positions })

  const commitHistory = useCallback(() => {
    history.push({ workflow, positions })
  }, [workflow, positions, history])

  const handleUndo = useCallback(() => {
    const entry = history.undo()
    if (entry) {
      setWorkflow(entry.workflow)
      setPositions(entry.positions)
    }
  }, [history])

  const handleRedo = useCallback(() => {
    const entry = history.redo()
    if (entry) {
      setWorkflow(entry.workflow)
      setPositions(entry.positions)
    }
  }, [history])

  // ── Auto-layout positions ──────────────────────────────────────────────────

  const autoLayout = useCallback((states: Record<string, WorkflowState>) => {
    const entries = Object.entries(states).sort(([, a], [, b]) => a.sequence - b.sequence)
    const mainStates = entries.filter(([key]) => !isTerminalState(key))
    const terminalStates = entries.filter(([key]) => isTerminalState(key))

    const newPositions: Record<string, NodePosition> = {}
    const startX = CANVAS_PADDING
    const startY = 200
    const gapX = NODE_WIDTH + 80

    mainStates.forEach(([key], idx) => {
      newPositions[key] = {
        x: snapToGrid(startX + idx * gapX),
        y: snapToGrid(startY),
      }
    })

    // Terminal states below, centered
    const terminalStartX = startX + ((mainStates.length - 1) * gapX) / 2 - ((terminalStates.length - 1) * gapX) / 2
    terminalStates.forEach(([key], idx) => {
      newPositions[key] = {
        x: snapToGrid(terminalStartX + idx * gapX),
        y: snapToGrid(startY + NODE_HEIGHT + 120),
      }
    })

    return newPositions
  }, [])

  // Initialize positions
  useEffect(() => {
    const newPositions = autoLayout(workflow.states)
    setPositions(newPositions)
    // Set preview state to first state by sequence
    const sorted = Object.entries(workflow.states).sort(([, a], [, b]) => a.sequence - b.sequence)
    if (sorted.length > 0 && !previewState) {
      setPreviewState(sorted[0][0])
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load from API ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (!modelId) return
    setLoading(true)
    fetch(`/api/maker/models/${modelId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.data?.workflow) {
          const wf = data.data.workflow as WorkflowDefinition
          setWorkflow(wf)
          setPositions(autoLayout(wf.states))
          const sorted = Object.entries(wf.states).sort(([, a], [, b]) => a.sequence - b.sequence)
          if (sorted.length > 0) setPreviewState(sorted[0][0])
        }
      })
      .catch(() => toast.error('Failed to load model'))
      .finally(() => setLoading(false))
  }, [modelId, token, autoLayout])

  // ── Node actions ───────────────────────────────────────────────────────────

  const addState = useCallback((canvasX?: number, canvasY?: number) => {
    const label = `State ${Object.keys(workflow.states).length + 1}`
    const key = generateStateKey(label, workflow.states)
    const colorIdx = Object.keys(workflow.states).length % DEFAULT_COLORS.length

    const newState: WorkflowState = {
      label,
      sequence: getNextSequence(workflow.states),
      color: DEFAULT_COLORS[colorIdx],
    }

    const x = canvasX != null ? snapToGrid(canvasX - NODE_WIDTH / 2) : snapToGrid(CANVAS_PADDING + Object.keys(workflow.states).length * (NODE_WIDTH + 80))
    const y = canvasY != null ? snapToGrid(canvasY - NODE_HEIGHT / 2) : snapToGrid(200)

    setWorkflow((prev) => ({
      ...prev,
      states: { ...prev.states, [key]: newState },
    }))
    setPositions((prev) => ({ ...prev, [key]: { x, y } }))
    setSelectedNode(key)
    setEditingNode(key)
    setSelectedTransition(null)
    commitHistory()
  }, [workflow.states, commitHistory])

  const removeState = useCallback((key: string) => {
    setWorkflow((prev) => {
      const { [key]: _, ...restStates } = prev.states
      return {
        ...prev,
        states: restStates,
        transitions: prev.transitions.filter((t) => {
          const froms = Array.isArray(t.from) ? t.from : [t.from]
          if (t.to === key) return false
          const remainingFroms = froms.filter((f) => f !== key)
          if (remainingFroms.length === 0) return false
          // Update from if needed
          if (remainingFroms.length < froms.length) {
            t.from = remainingFroms.length === 1 ? remainingFroms[0] : remainingFroms
          }
          return true
        }),
      }
    })
    setPositions((prev) => {
      const { [key]: _, ...rest } = prev
      return rest
    })
    if (selectedNode === key) {
      setSelectedNode(null)
      setEditingNode(null)
    }
    commitHistory()
  }, [selectedNode, commitHistory])

  const updateState = useCallback((key: string, updates: Partial<WorkflowState>) => {
    setWorkflow((prev) => ({
      ...prev,
      states: {
        ...prev.states,
        [key]: { ...prev.states[key], ...updates },
      },
    }))
  }, [])

  const renameStateKey = useCallback((oldKey: string, newKey: string) => {
    if (newKey === oldKey) return
    if (newKey in workflow.states) {
      toast.error('State key already exists')
      return
    }
    const sanitized = newKey.replace(/[^a-z0-9_]/g, '')
    if (!sanitized) return

    setWorkflow((prev) => {
      const { [oldKey]: state, ...restStates } = prev.states
      return {
        ...prev,
        states: { ...restStates, [sanitized]: state },
        transitions: prev.transitions.map((t) => ({
          ...t,
          from: Array.isArray(t.from)
            ? t.from.map((f) => (f === oldKey ? sanitized : f))
            : t.from === oldKey ? sanitized : t.from,
          to: t.to === oldKey ? sanitized : t.to,
        })),
      }
    })
    setPositions((prev) => {
      const { [oldKey]: pos, ...rest } = prev
      return { ...rest, [sanitized]: pos }
    })
    if (selectedNode === oldKey) setSelectedNode(sanitized)
    if (editingNode === oldKey) setEditingNode(sanitized)
    if (previewState === oldKey) setPreviewState(sanitized)
    commitHistory()
  }, [workflow.states, selectedNode, editingNode, previewState, commitHistory])

  // ── Transition actions ─────────────────────────────────────────────────────

  const addTransition = useCallback((from: string, to: string) => {
    // Check for duplicates
    const exists = workflow.transitions.some((t) => {
      const froms = Array.isArray(t.from) ? t.from : [t.from]
      return froms.includes(from) && t.to === to
    })
    if (exists) {
      toast.error('Transition already exists')
      return
    }

    const label = `${workflow.states[from]?.label ?? from} → ${workflow.states[to]?.label ?? to}`
    setWorkflow((prev) => ({
      ...prev,
      transitions: [...prev.transitions, { from, to, label }],
    }))
    setSelectedTransition(workflow.transitions.length)
    setEditingTransition(workflow.transitions.length)
    setSelectedNode(null)
    commitHistory()
  }, [workflow, commitHistory])

  const removeTransition = useCallback((idx: number) => {
    setWorkflow((prev) => ({
      ...prev,
      transitions: prev.transitions.filter((_, i) => i !== idx),
    }))
    if (selectedTransition === idx) {
      setSelectedTransition(null)
      setEditingTransition(null)
    }
    commitHistory()
  }, [selectedTransition, commitHistory])

  const updateTransition = useCallback((idx: number, updates: Partial<WorkflowTransition>) => {
    setWorkflow((prev) => ({
      ...prev,
      transitions: prev.transitions.map((t, i) => (i === idx ? { ...t, ...updates } : t)),
    }))
  }, [])

  // ── Canvas event helpers ───────────────────────────────────────────────────

  const screenToCanvas = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const rect = svg.getBoundingClientRect()
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    }
  }, [pan, zoom])

  // ── Mouse handlers ─────────────────────────────────────────────────────────

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    // Only handle left clicks directly on the SVG background
    if (e.button !== 0) return
    e.preventDefault() // Prevent native drag / text selection
    const target = e.target as Element
    if (target !== svgRef.current && !target.classList.contains('canvas-bg')) return

    setSelectedNode(null)
    setSelectedTransition(null)
    setEditingNode(null)
    setEditingTransition(null)

    // Start panning
    setIsPanning(true)
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
  }, [pan])

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y })
      return
    }

    if (dragging) {
      const pos = screenToCanvas(e.clientX, e.clientY)
      setPositions((prev) => ({
        ...prev,
        [dragging]: {
          x: snapToGrid(pos.x - dragOffset.x),
          y: snapToGrid(pos.y - dragOffset.y),
        },
      }))
      return
    }

    if (connectingFrom) {
      const pos = screenToCanvas(e.clientX, e.clientY)
      setConnectMousePos(pos)
    }
  }, [isPanning, panStart, dragging, dragOffset, connectingFrom, screenToCanvas])

  const handleCanvasMouseUp = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (isPanning) {
      setIsPanning(false)
      return
    }

    if (dragging) {
      setDragging(null)
      commitHistory()
      return
    }

    if (connectingFrom) {
      // Check if we dropped on a node
      const pos = screenToCanvas(e.clientX, e.clientY)
      const targetKey = Object.entries(positions).find(([key, p]) => {
        if (key === connectingFrom) return false
        return pos.x >= p.x && pos.x <= p.x + NODE_WIDTH && pos.y >= p.y && pos.y <= p.y + NODE_HEIGHT
      })
      if (targetKey) {
        addTransition(connectingFrom, targetKey[0])
      }
      setConnectingFrom(null)
      setConnectMousePos(null)
    }
  }, [isPanning, dragging, connectingFrom, positions, screenToCanvas, addTransition, commitHistory])

  const handleCanvasWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    const factor = e.deltaY > 0 ? 0.9 : 1.1
    setZoom((prev) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev * factor)))
  }, [])

  const handleNodeMouseDown = useCallback((e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    e.preventDefault() // Prevent native drag / text selection
    if (e.button !== 0) return

    if (connectingFrom) return // Don't drag while connecting

    setSelectedNode(key)
    setSelectedTransition(null)

    const pos = screenToCanvas(e.clientX, e.clientY)
    const nodePos = positions[key]
    if (nodePos) {
      setDragOffset({ x: pos.x - nodePos.x, y: pos.y - nodePos.y })
      setDragging(key)
    }
  }, [connectingFrom, positions, screenToCanvas])

  const handleNodeDoubleClick = useCallback((e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    setEditingNode(key)
    setEditingTransition(null)
  }, [])

  const handleNodeMouseUp = useCallback((e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    if (connectingFrom && connectingFrom !== key) {
      addTransition(connectingFrom, key)
      setConnectingFrom(null)
      setConnectMousePos(null)
    }
  }, [connectingFrom, addTransition])

  const handleStartConnect = useCallback((e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    e.preventDefault()
    setConnectingFrom(key)
    const pos = screenToCanvas(e.clientX, e.clientY)
    setConnectMousePos(pos)
  }, [screenToCanvas])

  // Global mouseup/mousemove — handles drag/pan release when cursor leaves the SVG
  useEffect(() => {
    if (!dragging && !isPanning && !connectingFrom) return

    // Prevent browser text selection while dragging
    document.body.style.userSelect = 'none'

    const handleGlobalMouseMove = (e: MouseEvent) => {
      e.preventDefault()
      if (isPanning) {
        setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y })
        return
      }
      if (dragging) {
        const pos = screenToCanvas(e.clientX, e.clientY)
        setPositions((prev) => ({
          ...prev,
          [dragging]: {
            x: snapToGrid(pos.x - dragOffset.x),
            y: snapToGrid(pos.y - dragOffset.y),
          },
        }))
        return
      }
      if (connectingFrom) {
        const pos = screenToCanvas(e.clientX, e.clientY)
        setConnectMousePos(pos)
      }
    }

    const handleGlobalMouseUp = () => {
      if (isPanning) setIsPanning(false)
      if (dragging) { setDragging(null); commitHistory() }
      if (connectingFrom) { setConnectingFrom(null); setConnectMousePos(null) }
    }

    window.addEventListener('mousemove', handleGlobalMouseMove)
    window.addEventListener('mouseup', handleGlobalMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove)
      window.removeEventListener('mouseup', handleGlobalMouseUp)
      document.body.style.userSelect = ''
    }
  }, [dragging, isPanning, connectingFrom, panStart, dragOffset, screenToCanvas, commitHistory])

  const handleCanvasDoubleClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const target = e.target as Element
    if (target !== svgRef.current && !target.classList.contains('canvas-bg')) return
    const pos = screenToCanvas(e.clientX, e.clientY)
    addState(pos.x, pos.y)
  }, [screenToCanvas, addState])

  // ── Zoom controls ──────────────────────────────────────────────────────────

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(MAX_ZOOM, prev * 1.2))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(MIN_ZOOM, prev / 1.2))
  }, [])

  const handleFitToScreen = useCallback(() => {
    if (Object.keys(positions).length === 0) return
    const container = containerRef.current
    if (!container) return

    const allX = Object.values(positions).map((p) => p.x)
    const allY = Object.values(positions).map((p) => p.y)
    const minX = Math.min(...allX) - CANVAS_PADDING
    const minY = Math.min(...allY) - CANVAS_PADDING
    const maxX = Math.max(...allX) + NODE_WIDTH + CANVAS_PADDING
    const maxY = Math.max(...allY) + NODE_HEIGHT + CANVAS_PADDING
    const contentW = maxX - minX
    const contentH = maxY - minY

    const cw = container.clientWidth
    const ch = container.clientHeight
    const newZoom = Math.min(cw / contentW, ch / contentH, 1.5)

    setZoom(newZoom)
    setPan({
      x: (cw - contentW * newZoom) / 2 - minX * newZoom,
      y: (ch - contentH * newZoom) / 2 - minY * newZoom,
    })
  }, [positions])

  const handleAutoLayout = useCallback(() => {
    const newPositions = autoLayout(workflow.states)
    setPositions(newPositions)
    commitHistory()
    setTimeout(handleFitToScreen, 50)
  }, [workflow.states, autoLayout, commitHistory, handleFitToScreen])

  // ── Import / Export ────────────────────────────────────────────────────────

  const handleExport = useCallback(() => {
    const json = JSON.stringify(workflow, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `workflow-${workflow.field || 'definition'}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Workflow exported')
  }, [workflow])

  const handleImportFile = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string) as WorkflowDefinition
        if (!parsed.field || !parsed.states) {
          toast.error('Invalid workflow definition: missing field or states')
          return
        }
        setWorkflow(parsed)
        setPositions(autoLayout(parsed.states))
        const sorted = Object.entries(parsed.states).sort(([, a], [, b]) => a.sequence - b.sequence)
        if (sorted.length > 0) setPreviewState(sorted[0][0])
        setSelectedNode(null)
        setEditingNode(null)
        setSelectedTransition(null)
        setEditingTransition(null)
        commitHistory()
        toast.success('Workflow imported')
      } catch {
        toast.error('Invalid JSON file')
      }
    }
    reader.readAsText(file)
    // Reset input so re-importing the same file triggers change
    e.target.value = ''
  }, [autoLayout, commitHistory])

  const handleImportJson = useCallback(() => {
    try {
      const parsed = JSON.parse(importJson) as WorkflowDefinition
      if (!parsed.field || !parsed.states) {
        toast.error('Invalid workflow definition')
        return
      }
      setWorkflow(parsed)
      setPositions(autoLayout(parsed.states))
      const sorted = Object.entries(parsed.states).sort(([, a], [, b]) => a.sequence - b.sequence)
      if (sorted.length > 0) setPreviewState(sorted[0][0])
      setShowImport(false)
      setImportJson('')
      commitHistory()
      toast.success('Workflow imported')
    } catch {
      toast.error('Invalid JSON')
    }
  }, [importJson, autoLayout, commitHistory])

  // ── Apply to model ─────────────────────────────────────────────────────────

  const handleApplyToModel = useCallback(async () => {
    if (!modelId) {
      toast.error('No model selected')
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`/api/maker/models/${modelId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ workflow }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Workflow applied to model')
      } else {
        toast.error(data.error || 'Failed to apply workflow')
      }
    } catch {
      toast.error('Network error')
    } finally {
      setSaving(false)
    }
  }, [modelId, token, workflow])

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Delete selected
      if ((e.key === 'Delete' || e.key === 'Backspace') && !editingNode && !editingTransition) {
        if (selectedNode) {
          e.preventDefault()
          removeState(selectedNode)
        } else if (selectedTransition !== null) {
          e.preventDefault()
          removeTransition(selectedTransition)
        }
      }
      // Escape
      if (e.key === 'Escape') {
        setSelectedNode(null)
        setSelectedTransition(null)
        setEditingNode(null)
        setEditingTransition(null)
        setConnectingFrom(null)
        setConnectMousePos(null)
      }
      // Undo/Redo
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        handleUndo()
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'Z' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        handleRedo()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedNode, selectedTransition, editingNode, editingTransition, removeState, removeTransition, handleUndo, handleRedo])

  // ── Compute edge data ──────────────────────────────────────────────────────

  const edgeData = useMemo(() => {
    // Track parallel edges between same node pairs to offset them
    const pairCounts: Record<string, number> = {}
    const pairIndices: Record<string, number> = {}

    return workflow.transitions.map((t, idx) => {
      const froms = Array.isArray(t.from) ? t.from : [t.from]

      return froms.map((fromKey) => {
        if (!(fromKey in positions) || !(t.to in positions)) return null

        const pairKey = [fromKey, t.to].sort().join('|')
        if (!(pairKey in pairCounts)) {
          // Count all edges between this pair
          const count = workflow.transitions.reduce((acc, tr) => {
            const tFroms = Array.isArray(tr.from) ? tr.from : [tr.from]
            return acc + tFroms.filter((f) => {
              const pk = [f, tr.to].sort().join('|')
              return pk === pairKey
            }).length
          }, 0)
          pairCounts[pairKey] = count
          pairIndices[pairKey] = 0
        }
        const edgeIndex = pairIndices[pairKey]
        pairIndices[pairKey]++
        const totalForPair = pairCounts[pairKey]
        const offset = totalForPair <= 1 ? 0 : edgeIndex - (totalForPair - 1) / 2

        const path = computeEdgePath(positions[fromKey], positions[t.to], offset)
        const mid = getPathMidpoint(path)

        return { fromKey, toKey: t.to, path, mid, transitionIdx: idx, label: t.label }
      }).filter(Boolean)
    }).flat() as Array<{
      fromKey: string
      toKey: string
      path: string
      mid: { x: number; y: number }
      transitionIdx: number
      label?: string
    }>
  }, [workflow.transitions, positions])

  // ── Preview: available transitions from current preview state ───────────────

  const previewTransitions = useMemo(() => {
    return workflow.transitions.filter((t) => {
      const froms = Array.isArray(t.from) ? t.from : [t.from]
      return froms.includes(previewState)
    })
  }, [workflow.transitions, previewState])

  // ── Sorted states for preview ──────────────────────────────────────────────

  const sortedStates = useMemo(() => {
    return Object.entries(workflow.states)
      .map(([key, state]) => ({ key, ...state }))
      .sort((a, b) => a.sequence - b.sequence)
  }, [workflow.states])

  const mainPreviewStates = useMemo(() => sortedStates.filter((s) => !isTerminalState(s.key)), [sortedStates])
  const terminalPreviewStates = useMemo(() => sortedStates.filter((s) => isTerminalState(s.key)), [sortedStates])

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* ── Toolbar ──────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2 shrink-0">
        <h2 className="text-sm font-semibold text-foreground mr-2">Workflow Designer</h2>
        <div className="h-4 w-px bg-border" />

        {/* Field name */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Field:</span>
          <Input
            value={workflow.field}
            onChange={(e) => setWorkflow((prev) => ({ ...prev, field: e.target.value }))}
            className="h-7 w-28 text-xs font-mono"
            placeholder="status"
          />
        </div>

        <div className="h-4 w-px bg-border" />

        {/* Undo/Redo */}
        <Button variant="ghost" size="icon-sm" onClick={handleUndo} disabled={!history.canUndo} title="Undo">
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={handleRedo} disabled={!history.canRedo} title="Redo">
          <Redo2 className="h-4 w-4" />
        </Button>

        <div className="h-4 w-px bg-border" />

        {/* Zoom */}
        <Button variant="ghost" size="icon-sm" onClick={handleZoomOut} title="Zoom out">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-xs text-muted-foreground w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon-sm" onClick={handleZoomIn} title="Zoom in">
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={handleFitToScreen} title="Fit to screen">
          <Maximize2 className="h-4 w-4" />
        </Button>

        <div className="flex-1" />

        {/* Actions */}
        <Button variant="ghost" size="sm" onClick={() => setPreviewMode(!previewMode)}>
          {previewMode ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
          {previewMode ? 'Edit' : 'Preview'}
        </Button>
        <Button variant="ghost" size="sm" onClick={handleAutoLayout}>
          <GripHorizontal className="h-4 w-4 mr-1" />
          Auto Layout
        </Button>
        <Button variant="outline" size="sm" onClick={handleImportFile}>
          <Upload className="h-4 w-4 mr-1" />
          Import
        </Button>
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="h-4 w-4 mr-1" />
          Export
        </Button>
        {modelId && (
          <Button size="sm" onClick={handleApplyToModel} disabled={saving}>
            <Save className="h-4 w-4 mr-1" />
            {saving ? 'Saving...' : 'Apply to Model'}
          </Button>
        )}
      </div>

      {/* ── Preview StatusBar ────────────────────────────────────────────── */}
      {previewMode && (
        <div className="border-b border-border bg-muted/30 px-4 py-3 shrink-0">
          <div className="text-xs font-medium text-muted-foreground mb-2">StatusBar Preview</div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Workflow status preview">
            {mainPreviewStates.map((state, idx) => {
              const isCurrent = state.key === previewState
              const currentIdx = mainPreviewStates.findIndex((s) => s.key === previewState)
              const isPast = currentIdx >= 0 && idx < currentIdx
              const canTransition = previewTransitions.some((t) => t.to === state.key)

              return (
                <React.Fragment key={state.key}>
                  {idx > 0 && (
                    <ChevronRight
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 transition-colors',
                        isPast ? 'text-emerald-500/60' : 'text-muted-foreground/30',
                      )}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => canTransition && setPreviewState(state.key)}
                    disabled={!canTransition || isCurrent}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap',
                      isCurrent && 'text-white shadow-sm',
                      isPast && 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400',
                      !isCurrent && !isPast && 'bg-muted text-muted-foreground',
                      canTransition && !isCurrent && 'hover:ring-2 hover:ring-primary/20 cursor-pointer active:scale-95',
                      !canTransition && !isCurrent && 'cursor-default',
                    )}
                    style={isCurrent && state.color ? { backgroundColor: state.color } : undefined}
                  >
                    {state.label}
                  </button>
                </React.Fragment>
              )
            })}

            {terminalPreviewStates.length > 0 && (
              <>
                <div className="flex-1" />
                {terminalPreviewStates.map((state) => {
                  const isCurrent = state.key === previewState
                  const canTransition = previewTransitions.some((t) => t.to === state.key)

                  return (
                    <button
                      key={state.key}
                      type="button"
                      onClick={() => canTransition && setPreviewState(state.key)}
                      disabled={!canTransition || isCurrent}
                      className={cn(
                        'flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap',
                        isCurrent && 'bg-destructive text-destructive-foreground shadow-sm',
                        !isCurrent && 'bg-muted text-muted-foreground',
                        canTransition && !isCurrent && 'hover:ring-2 hover:ring-destructive/20 cursor-pointer active:scale-95',
                        !canTransition && !isCurrent && 'cursor-default',
                      )}
                    >
                      <X className="h-3 w-3" />
                      {state.label}
                    </button>
                  )
                })}
              </>
            )}
          </div>

          {/* Available transition buttons */}
          {previewTransitions.length > 0 && (
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-muted-foreground">Actions:</span>
              {previewTransitions.map((t, idx) => (
                <Button
                  key={idx}
                  variant={isTerminalState(t.to) ? 'destructive' : 'outline'}
                  size="sm"
                  onClick={() => setPreviewState(t.to)}
                >
                  <Play className="h-3 w-3 mr-1" />
                  {t.label || t.to}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Main area: Canvas + Panel ────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0">
        {/* ── SVG Canvas ───────────────────────────────────────────────── */}
        <div
          ref={containerRef}
          className={cn(
            'flex-1 relative overflow-hidden',
            connectingFrom && 'cursor-crosshair',
            isPanning && 'cursor-grabbing',
            !connectingFrom && !isPanning && !dragging && 'cursor-grab',
          )}
        >
          {/* Canvas instructions */}
          {Object.keys(workflow.states).length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <div className="text-center text-muted-foreground">
                <CircleDot className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">Double-click to add a state</p>
                <p className="text-xs mt-1">Or use the + button in the toolbar</p>
              </div>
            </div>
          )}

          <svg
            ref={svgRef}
            className="w-full h-full select-none"
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onDoubleClick={handleCanvasDoubleClick}
            onWheel={handleCanvasWheel}
          >
            <defs>
              <marker
                id="arrowhead"
                markerWidth="10"
                markerHeight="8"
                refX="9"
                refY="4"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path
                  d="M 0 0 L 10 4 L 0 8 Z"
                  className="fill-muted-foreground/60"
                />
              </marker>
              <marker
                id="arrowhead-selected"
                markerWidth="10"
                markerHeight="8"
                refX="9"
                refY="4"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path
                  d="M 0 0 L 10 4 L 0 8 Z"
                  className="fill-primary"
                />
              </marker>
              <marker
                id="arrowhead-connecting"
                markerWidth="10"
                markerHeight="8"
                refX="9"
                refY="4"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path
                  d="M 0 0 L 10 4 L 0 8 Z"
                  className="fill-primary/50"
                />
              </marker>
              {/* Grid pattern */}
              <pattern id="grid" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
                <circle cx={GRID_SIZE / 2} cy={GRID_SIZE / 2} r="0.5" className="fill-muted-foreground/10" />
              </pattern>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Grid background */}
              <rect
                x="-5000"
                y="-5000"
                width="10000"
                height="10000"
                fill="url(#grid)"
                className="canvas-bg"
              />

              {/* ── Edges ──────────────────────────────────────────────── */}
              {edgeData.map((edge, idx) => {
                const isSelected = selectedTransition === edge.transitionIdx
                const isHighlighted = previewMode && previewTransitions.some((t) => {
                  const froms = Array.isArray(t.from) ? t.from : [t.from]
                  return froms.includes(edge.fromKey) && t.to === edge.toKey
                })

                return (
                  <g key={`edge-${idx}`}>
                    {/* Hit area for clicking */}
                    <path
                      d={edge.path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="16"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedTransition(edge.transitionIdx)
                        setSelectedNode(null)
                        setEditingNode(null)
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation()
                        setEditingTransition(edge.transitionIdx)
                        setSelectedTransition(edge.transitionIdx)
                      }}
                    />
                    {/* Visible edge */}
                    <path
                      d={edge.path}
                      fill="none"
                      stroke={isSelected ? 'hsl(var(--primary))' : isHighlighted ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground) / 0.35)'}
                      strokeWidth={isSelected ? 2.5 : isHighlighted ? 2 : 1.5}
                      strokeDasharray={isHighlighted && !isSelected ? '6 3' : undefined}
                      markerEnd={isSelected ? 'url(#arrowhead-selected)' : 'url(#arrowhead)'}
                      className="transition-all pointer-events-none"
                    />
                    {/* Edge label */}
                    {edge.label && (
                      <g
                        transform={`translate(${edge.mid.x}, ${edge.mid.y})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedTransition(edge.transitionIdx)
                          setSelectedNode(null)
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation()
                          setEditingTransition(edge.transitionIdx)
                          setSelectedTransition(edge.transitionIdx)
                        }}
                      >
                        <rect
                          x={-edge.label.length * 3.2 - 6}
                          y={-10}
                          width={edge.label.length * 6.4 + 12}
                          height={20}
                          rx="4"
                          className={cn(
                            isSelected ? 'fill-primary/10 stroke-primary' : 'fill-card stroke-border',
                          )}
                          strokeWidth="1"
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          className={cn(
                            'text-[10px] font-medium pointer-events-none',
                            isSelected ? 'fill-primary' : 'fill-muted-foreground',
                          )}
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}

              {/* ── Connecting line (while dragging to create transition) ── */}
              {connectingFrom && connectMousePos && positions[connectingFrom] && (
                <line
                  x1={getNodeCenter(positions[connectingFrom]).cx}
                  y1={getNodeCenter(positions[connectingFrom]).cy}
                  x2={connectMousePos.x}
                  y2={connectMousePos.y}
                  stroke="hsl(var(--primary) / 0.5)"
                  strokeWidth="2"
                  strokeDasharray="6 3"
                  markerEnd="url(#arrowhead-connecting)"
                  className="pointer-events-none"
                />
              )}

              {/* ── Nodes ──────────────────────────────────────────────── */}
              {Object.entries(workflow.states).map(([key, state]) => {
                const pos = positions[key]
                if (!pos) return null

                const isSelected = selectedNode === key
                const isTerminal = isTerminalState(key)
                const isActiveInPreview = previewMode && previewState === key
                const color = state.color || '#3b82f6'

                return (
                  <g
                    key={key}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onMouseDown={(e) => handleNodeMouseDown(e, key)}
                    onMouseUp={(e) => handleNodeMouseUp(e, key)}
                    onDoubleClick={(e) => handleNodeDoubleClick(e, key)}
                    className={cn(
                      'cursor-grab',
                      dragging === key && 'cursor-grabbing',
                    )}
                  >
                    {/* Selection ring */}
                    {isSelected && (
                      <rect
                        x={-4}
                        y={-4}
                        width={NODE_WIDTH + 8}
                        height={NODE_HEIGHT + 8}
                        rx={NODE_RADIUS + 2}
                        fill="none"
                        stroke="hsl(var(--primary))"
                        strokeWidth="2"
                        strokeDasharray="4 2"
                        className="animate-pulse"
                      />
                    )}

                    {/* Node body */}
                    <rect
                      x={0}
                      y={0}
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={isTerminal ? NODE_RADIUS * 2 : NODE_RADIUS}
                      fill={isActiveInPreview ? color : 'hsl(var(--card))'}
                      stroke={isSelected ? 'hsl(var(--primary))' : color}
                      strokeWidth={isSelected ? 2.5 : 2}
                      className="transition-colors"
                    />

                    {/* Terminal indicator (dashed border) */}
                    {isTerminal && !isActiveInPreview && (
                      <rect
                        x={3}
                        y={3}
                        width={NODE_WIDTH - 6}
                        height={NODE_HEIGHT - 6}
                        rx={NODE_RADIUS * 2 - 2}
                        fill="none"
                        stroke={color}
                        strokeWidth="1"
                        strokeDasharray="3 2"
                        opacity="0.5"
                        className="pointer-events-none"
                      />
                    )}

                    {/* Color bar at the top */}
                    <rect
                      x={1}
                      y={1}
                      width={NODE_WIDTH - 2}
                      height={4}
                      rx={isTerminal ? NODE_RADIUS * 2 : NODE_RADIUS}
                      fill={color}
                      className="pointer-events-none"
                    />

                    {/* State icon */}
                    {isTerminal ? (
                      <g transform="translate(12, 22)" className="pointer-events-none">
                        <Ban
                          width={16}
                          height={16}
                          stroke={isActiveInPreview ? '#fff' : 'hsl(var(--destructive))'}
                          strokeWidth={2}
                          fill="none"
                        />
                      </g>
                    ) : (
                      <circle
                        cx={20}
                        cy={30}
                        r={5}
                        fill={isActiveInPreview ? '#fff' : color}
                        className="pointer-events-none"
                      />
                    )}

                    {/* Label */}
                    <text
                      x={38}
                      y={27}
                      dominantBaseline="central"
                      className={cn(
                        'text-xs font-semibold pointer-events-none select-none',
                        isActiveInPreview ? 'fill-white' : 'fill-foreground',
                      )}
                    >
                      {state.label.length > 14 ? state.label.slice(0, 13) + '...' : state.label}
                    </text>

                    {/* Key */}
                    <text
                      x={38}
                      y={44}
                      dominantBaseline="central"
                      className={cn(
                        'text-[9px] font-mono pointer-events-none select-none',
                        isActiveInPreview ? 'fill-white/70' : 'fill-muted-foreground',
                      )}
                    >
                      {key}
                    </text>

                    {/* Sequence badge */}
                    <g transform={`translate(${NODE_WIDTH - 28}, 14)`} className="pointer-events-none">
                      <rect
                        x={0}
                        y={0}
                        width={20}
                        height={14}
                        rx={3}
                        fill={isActiveInPreview ? 'rgba(255,255,255,0.25)' : 'hsl(var(--muted))'}
                      />
                      <text
                        x={10}
                        y={7}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className={cn(
                          'text-[8px] font-mono pointer-events-none',
                          isActiveInPreview ? 'fill-white/90' : 'fill-muted-foreground',
                        )}
                      >
                        {state.sequence}
                      </text>
                    </g>

                    {/* Connection handle (right side) — drag from here to create transition */}
                    {!previewMode && (
                      <g
                        transform={`translate(${NODE_WIDTH}, ${NODE_HEIGHT / 2})`}
                        onMouseDown={(e) => handleStartConnect(e, key)}
                        className="cursor-crosshair"
                      >
                        <circle
                          cx={0}
                          cy={0}
                          r={6}
                          fill="hsl(var(--card))"
                          stroke={color}
                          strokeWidth="2"
                          className="transition-all hover:r-8"
                        />
                        <circle
                          cx={0}
                          cy={0}
                          r={2.5}
                          fill={color}
                          className="pointer-events-none"
                        />
                      </g>
                    )}
                  </g>
                )
              })}
            </g>
          </svg>

          {/* Add state button (floating) */}
          {!previewMode && (
            <div className="absolute bottom-4 left-4 z-10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => addState()}
                className="shadow-md bg-card"
              >
                <Plus className="h-4 w-4 mr-1" />
                Add State
              </Button>
            </div>
          )}

          {/* Canvas hint */}
          {connectingFrom && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded-full shadow-md">
              Click on a target state to create transition — Escape to cancel
            </div>
          )}
        </div>

        {/* ── Properties Panel ───────────────────────────────────────────── */}
        {(editingNode || editingTransition !== null || showImport) && !previewMode && (
          <div className="w-80 border-l border-border bg-card shrink-0 overflow-y-auto">
            {/* ── Node Editor ──────────────────────────────────────────── */}
            {editingNode && workflow.states[editingNode] && (
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Edit State</h3>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => { setEditingNode(null); setSelectedNode(null) }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-3">
                  {/* Key */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Key</label>
                    <Input
                      value={editingNode}
                      onChange={(e) => renameStateKey(editingNode, e.target.value)}
                      className="h-8 text-xs font-mono"
                      placeholder="state_key"
                    />
                    {isTerminalState(editingNode) && (
                      <p className="text-[10px] text-muted-foreground mt-1">
                        This is a terminal state (displayed differently in StatusBar)
                      </p>
                    )}
                  </div>

                  {/* Label */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Label</label>
                    <Input
                      value={workflow.states[editingNode]?.label ?? ''}
                      onChange={(e) => updateState(editingNode, { label: e.target.value })}
                      className="h-8 text-xs"
                      placeholder="Display label"
                    />
                  </div>

                  {/* Sequence */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Sequence</label>
                    <Input
                      type="number"
                      value={workflow.states[editingNode]?.sequence ?? 0}
                      onChange={(e) => updateState(editingNode, { sequence: parseInt(e.target.value, 10) || 0 })}
                      className="h-8 text-xs"
                      min={0}
                      step={10}
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Determines order in the StatusBar pipeline
                    </p>
                  </div>

                  {/* Color */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={workflow.states[editingNode]?.color ?? '#3b82f6'}
                        onChange={(e) => updateState(editingNode, { color: e.target.value })}
                        className="h-8 w-8 border border-input rounded cursor-pointer p-0.5"
                      />
                      <Input
                        value={workflow.states[editingNode]?.color ?? '#3b82f6'}
                        onChange={(e) => updateState(editingNode, { color: e.target.value })}
                        className="h-8 text-xs font-mono flex-1"
                        placeholder="#3b82f6"
                      />
                    </div>
                    {/* Color presets */}
                    <div className="flex gap-1 mt-2 flex-wrap">
                      {DEFAULT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={cn(
                            'w-5 h-5 rounded-full border-2 transition-transform hover:scale-110',
                            workflow.states[editingNode]?.color === c
                              ? 'border-foreground scale-110'
                              : 'border-transparent',
                          )}
                          style={{ backgroundColor: c }}
                          onClick={() => updateState(editingNode, { color: c })}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Transitions from/to this state */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Transitions</label>
                    <div className="space-y-1">
                      {workflow.transitions.map((t, idx) => {
                        const froms = Array.isArray(t.from) ? t.from : [t.from]
                        const isFrom = froms.includes(editingNode)
                        const isTo = t.to === editingNode
                        if (!isFrom && !isTo) return null

                        return (
                          <div
                            key={idx}
                            className={cn(
                              'flex items-center gap-1 text-[10px] px-2 py-1 rounded cursor-pointer transition-colors',
                              selectedTransition === idx ? 'bg-primary/10' : 'bg-muted hover:bg-muted/80',
                            )}
                            onClick={() => {
                              setSelectedTransition(idx)
                              setEditingTransition(idx)
                            }}
                          >
                            <span className="font-mono text-muted-foreground">
                              {froms.join(', ')}
                            </span>
                            <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="font-mono text-muted-foreground">{t.to}</span>
                            {t.label && (
                              <Badge variant="outline" className="text-[9px] ml-auto h-4 px-1">
                                {t.label}
                              </Badge>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Delete state */}
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full"
                    onClick={() => removeState(editingNode)}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Delete State
                  </Button>
                </div>
              </div>
            )}

            {/* ── Transition Editor ────────────────────────────────────── */}
            {editingTransition !== null && workflow.transitions[editingTransition] && !editingNode && (
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Edit Transition</h3>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => { setEditingTransition(null); setSelectedTransition(null) }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {(() => {
                  const t = workflow.transitions[editingTransition]
                  if (!t) return null
                  const froms = Array.isArray(t.from) ? t.from : [t.from]

                  return (
                    <div className="space-y-3">
                      {/* From */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">From State(s)</label>
                        <div className="flex flex-wrap gap-1">
                          {froms.map((f) => (
                            <Badge key={f} variant="outline" className="text-xs">
                              {workflow.states[f]?.label ?? f}
                              {froms.length > 1 && (
                                <button
                                  type="button"
                                  className="ml-1 hover:text-destructive"
                                  onClick={() => {
                                    const newFroms = froms.filter((x) => x !== f)
                                    if (newFroms.length === 0) return
                                    updateTransition(editingTransition, {
                                      from: newFroms.length === 1 ? newFroms[0] : newFroms,
                                    })
                                  }}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </Badge>
                          ))}
                        </div>
                        {/* Add from state */}
                        <div className="mt-1">
                          <select
                            className="w-full h-7 text-xs border border-input rounded-md bg-transparent px-2"
                            value=""
                            onChange={(e) => {
                              if (!e.target.value) return
                              const newFrom = e.target.value
                              if (froms.includes(newFrom)) return
                              const updated = [...froms, newFrom]
                              updateTransition(editingTransition, {
                                from: updated.length === 1 ? updated[0] : updated,
                              })
                              e.target.value = ''
                            }}
                          >
                            <option value="">Add source state...</option>
                            {Object.entries(workflow.states)
                              .filter(([k]) => !froms.includes(k))
                              .map(([k, s]) => (
                                <option key={k} value={k}>{s.label} ({k})</option>
                              ))}
                          </select>
                        </div>
                      </div>

                      {/* To */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">To State</label>
                        <select
                          className="w-full h-8 text-xs border border-input rounded-md bg-transparent px-2"
                          value={t.to}
                          onChange={(e) => updateTransition(editingTransition, { to: e.target.value })}
                        >
                          {Object.entries(workflow.states).map(([k, s]) => (
                            <option key={k} value={k}>{s.label} ({k})</option>
                          ))}
                        </select>
                      </div>

                      {/* Label */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Button Label</label>
                        <Input
                          value={t.label ?? ''}
                          onChange={(e) => updateTransition(editingTransition, { label: e.target.value })}
                          className="h-8 text-xs"
                          placeholder="e.g., Confirm, Approve"
                        />
                      </div>

                      {/* Groups */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">
                          Allowed Groups (access control)
                        </label>
                        <MultiSelect
                          options={groupOptions}
                          value={t.groups ?? []}
                          onChange={(value) =>
                            updateTransition(editingTransition, { groups: value })
                          }
                          placeholder="Select groups..."
                          searchPlaceholder="Search groups..."
                          emptyMessage="No groups found"
                          className="text-xs"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Leave empty for unrestricted access.
                        </p>
                      </div>

                      {/* Groups badges */}
                      {t.groups && t.groups.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {t.groups.map((g, gi) => (
                            <Badge key={gi} variant="secondary" className="text-[10px]">
                              {g}
                              <button
                                type="button"
                                className="ml-1 hover:text-destructive"
                                onClick={() =>
                                  updateTransition(editingTransition, {
                                    groups: t.groups?.filter((_, i) => i !== gi),
                                  })
                                }
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}

                      {/* Delete transition */}
                      <Button
                        variant="destructive"
                        size="sm"
                        className="w-full"
                        onClick={() => removeTransition(editingTransition)}
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                        Delete Transition
                      </Button>
                    </div>
                  )
                })()}
              </div>
            )}

            {/* ── Import JSON Panel ────────────────────────────────────── */}
            {showImport && !editingNode && editingTransition === null && (
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Import JSON</h3>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowImport(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <textarea
                  value={importJson}
                  onChange={(e) => setImportJson(e.target.value)}
                  className="w-full h-64 border border-input rounded-md bg-transparent px-3 py-2 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder={'{\n  "field": "status",\n  "states": { ... },\n  "transitions": [ ... ]\n}'}
                />
                <Button size="sm" className="w-full" onClick={handleImportJson}>
                  <Upload className="h-4 w-4 mr-1" />
                  Import
                </Button>
              </div>
            )}
          </div>
        )}

        {/* ── JSON Preview Panel (collapsed sidebar when nothing selected) ── */}
        {!editingNode && editingTransition === null && !showImport && !previewMode && (
          <div className="w-72 border-l border-border bg-card shrink-0 overflow-y-auto">
            <div className="p-4 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Workflow Summary</h3>

              {/* States list */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    States ({Object.keys(workflow.states).length})
                  </span>
                  <Button variant="ghost" size="icon-sm" onClick={() => addState()}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="space-y-1">
                  {Object.entries(workflow.states)
                    .sort(([, a], [, b]) => a.sequence - b.sequence)
                    .map(([key, state]) => (
                      <div
                        key={key}
                        className={cn(
                          'flex items-center gap-2 px-2 py-1.5 rounded text-xs cursor-pointer transition-colors',
                          selectedNode === key ? 'bg-primary/10' : 'hover:bg-muted',
                        )}
                        onClick={() => {
                          setSelectedNode(key)
                          setEditingNode(key)
                          setSelectedTransition(null)
                          setEditingTransition(null)
                        }}
                      >
                        <div
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: state.color || '#3b82f6' }}
                        />
                        <span className="font-medium truncate flex-1">{state.label}</span>
                        <span className="text-muted-foreground font-mono text-[10px]">{key}</span>
                        {isTerminalState(key) && (
                          <Badge variant="outline" className="text-[9px] h-4 px-1">
                            terminal
                          </Badge>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              {/* Transitions list */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Transitions ({workflow.transitions.length})
                  </span>
                </div>
                <div className="space-y-1">
                  {workflow.transitions.map((t, idx) => {
                    const froms = Array.isArray(t.from) ? t.from : [t.from]

                    return (
                      <div
                        key={idx}
                        className={cn(
                          'flex items-center gap-1 px-2 py-1.5 rounded text-[10px] cursor-pointer transition-colors',
                          selectedTransition === idx ? 'bg-primary/10' : 'hover:bg-muted',
                        )}
                        onClick={() => {
                          setSelectedTransition(idx)
                          setEditingTransition(idx)
                          setSelectedNode(null)
                          setEditingNode(null)
                        }}
                      >
                        <span className="font-mono text-muted-foreground truncate">
                          {froms.join(', ')}
                        </span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="font-mono text-muted-foreground">{t.to}</span>
                        {t.label && (
                          <span className="ml-auto text-foreground font-medium truncate">
                            {t.label}
                          </span>
                        )}
                      </div>
                    )
                  })}
                  {workflow.transitions.length === 0 && (
                    <p className="text-[10px] text-muted-foreground text-center py-2">
                      Drag from the circle handle on a state to another state
                    </p>
                  )}
                </div>
              </div>

              {/* JSON output */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground">JSON Output</span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(workflow, null, 2))
                      toast.success('Copied to clipboard')
                    }}
                    title="Copy JSON"
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                </div>
                <pre className="text-[10px] font-mono bg-muted rounded p-2 overflow-auto max-h-64 text-muted-foreground whitespace-pre-wrap break-all">
                  {JSON.stringify(workflow, null, 2)}
                </pre>
              </div>

              {/* Import JSON button */}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setShowImport(true)}
              >
                <Upload className="h-4 w-4 mr-1" />
                Paste JSON
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default WorkflowDesigner
