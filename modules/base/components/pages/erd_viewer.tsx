import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  Search, ZoomIn, ZoomOut, Maximize2, Eye, EyeOff,
  Download, Loader2, AlertCircle, KeyRound, Link,
  Database, ArrowRight, Filter, Columns3, LayoutGrid,
  GripVertical, Minimize2, Link2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Types ──

interface FieldDef {
  name: string
  type: string
  required: boolean
  unique: boolean
  reference: string | null
  translate: boolean
  compute: string | null
  virtual: boolean
}

interface ModelDef {
  tableName: string
  className: string
  fieldCount: number
  fields: FieldDef[]
  options: {
    timestamps: boolean
    softDelete: boolean
    multiTenant: boolean
    audit: boolean
    acl: boolean
  }
}

interface Relationship {
  id: string
  sourceTable: string
  sourceField: string
  targetTable: string
  targetField: string
  type: 'many2one' | 'one2many' | 'many2many'
}

interface EntityPosition {
  x: number
  y: number
}

interface ERDViewerProps {
  token: string
  user?: any
}

// ── Constants ──

const TYPE_COLORS: Record<string, string> = {
  uuid: 'bg-purple-500',
  string: 'bg-emerald-500',
  integer: 'bg-blue-500',
  float: 'bg-amber-500',
  boolean: 'bg-cyan-500',
  datetime: 'bg-yellow-500',
  date: 'bg-yellow-500',
  enum: 'bg-pink-500',
  selection: 'bg-pink-500',
  text: 'bg-teal-500',
  json: 'bg-orange-500',
  jsonb: 'bg-orange-500',
  many2one: 'bg-indigo-500',
  one2many: 'bg-violet-500',
  many2many: 'bg-rose-500',
  decimal: 'bg-emerald-600',
  money: 'bg-emerald-600',
}

const CARD_WIDTH = 280
const CARD_HEADER_HEIGHT = 44
const CARD_FIELD_HEIGHT = 32
const CARD_PADDING = 8
const MIN_ZOOM = 0.25
const MAX_ZOOM = 2.0
const ZOOM_STEP = 0.1
const GRID_COLS = 6
const GRID_GAP_X = 360
const GRID_GAP_Y = 80
const STORAGE_KEY = 'buildlish_erd_positions'
const DOT_SIZE = 1.2
const DOT_GAP = 24

// ── Helpers ──

function getTypeColor(type: string): string {
  const normalized = (type || '').toLowerCase().replace(/\s+/g, '')
  return TYPE_COLORS[normalized] || 'bg-zinc-500'
}

function getModulePrefix(tableName: string): string {
  const parts = tableName.split('_')
  if (parts.length >= 2) return parts[0]
  return 'other'
}

function parseReference(ref: string | null): { table: string; field: string } | null {
  if (!ref) return null
  const cleaned = ref.replace(/['"]/g, '').trim()
  if (!cleaned) return null
  if (cleaned.includes('.')) {
    const [table, field] = cleaned.split('.')
    return { table, field: field || 'id' }
  }
  return { table: cleaned, field: 'id' }
}

function buildRelationships(models: ModelDef[]): Relationship[] {
  const tableSet = new Set(models.map((m) => m.tableName))
  const relationships: Relationship[] = []
  const seen = new Set<string>()

  for (const model of models) {
    for (const field of model.fields) {
      const ref = parseReference(field.reference)
      if (!ref) continue
      if (!tableSet.has(ref.table)) continue

      const relType =
        field.type === 'many2many' ? 'many2many' :
        field.type === 'one2many' ? 'one2many' : 'many2one'

      const id = `${model.tableName}.${field.name}->${ref.table}.${ref.field}`
      if (seen.has(id)) continue
      seen.add(id)

      relationships.push({
        id,
        sourceTable: model.tableName,
        sourceField: field.name,
        targetTable: ref.table,
        targetField: ref.field,
        type: relType,
      })
    }
  }

  return relationships
}

function computeGridLayout(
  models: ModelDef[],
  relationships: Relationship[],
  compact: boolean,
): Record<string, EntityPosition> {
  // Group by module prefix and try to keep related models close
  const positions: Record<string, EntityPosition> = {}
  const adjacency: Record<string, Set<string>> = {}

  for (const m of models) adjacency[m.tableName] = new Set()
  for (const r of relationships) {
    adjacency[r.sourceTable]?.add(r.targetTable)
    adjacency[r.targetTable]?.add(r.sourceTable)
  }

  // Sort by module prefix, then by relationship count (most connected first)
  const sorted = [...models].sort((a, b) => {
    const prefA = getModulePrefix(a.tableName)
    const prefB = getModulePrefix(b.tableName)
    if (prefA !== prefB) return prefA.localeCompare(prefB)
    return (adjacency[b.tableName]?.size || 0) - (adjacency[a.tableName]?.size || 0)
  })

  const cardHeight = (m: ModelDef) =>
    compact
      ? CARD_HEADER_HEIGHT + CARD_PADDING * 2
      : CARD_HEADER_HEIGHT + m.fields.length * CARD_FIELD_HEIGHT + CARD_PADDING * 2

  let col = 0
  let row = 0
  let maxHeightInRow = 0

  for (const model of sorted) {
    const h = cardHeight(model)
    positions[model.tableName] = {
      x: 60 + col * GRID_GAP_X,
      y: 60 + row,
    }
    maxHeightInRow = Math.max(maxHeightInRow, h)
    col++
    if (col >= GRID_COLS) {
      col = 0
      row += maxHeightInRow + GRID_GAP_Y
      maxHeightInRow = 0
    }
  }

  return positions
}

function loadPositions(): Record<string, EntityPosition> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return null
}

function savePositions(positions: Record<string, EntityPosition>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(positions))
  } catch { /* ignore */ }
}

// ── Relationship Line Component ──

function RelationshipLine({
  rel,
  positions,
  models,
  compact,
  zoom,
  hoveredTable,
}: {
  rel: Relationship
  positions: Record<string, EntityPosition>
  models: ModelDef[]
  compact: boolean
  zoom: number
  hoveredTable: string | null
}) {
  const srcPos = positions[rel.sourceTable]
  const tgtPos = positions[rel.targetTable]
  if (!srcPos || !tgtPos) return null

  const srcModel = models.find((m) => m.tableName === rel.sourceTable)
  const tgtModel = models.find((m) => m.tableName === rel.targetTable)
  if (!srcModel || !tgtModel) return null

  // Find field index for source
  const srcFieldIdx = srcModel.fields.findIndex((f) => f.name === rel.sourceField)
  const tgtFieldIdx = tgtModel.fields.findIndex((f) => f.name === rel.targetField)

  const srcFieldY = compact
    ? CARD_HEADER_HEIGHT / 2
    : CARD_HEADER_HEIGHT + (srcFieldIdx >= 0 ? srcFieldIdx : 0) * CARD_FIELD_HEIGHT + CARD_FIELD_HEIGHT / 2

  const tgtFieldY = compact
    ? CARD_HEADER_HEIGHT / 2
    : CARD_HEADER_HEIGHT + (tgtFieldIdx >= 0 ? tgtFieldIdx : 0) * CARD_FIELD_HEIGHT + CARD_FIELD_HEIGHT / 2

  // Determine which side to connect from
  const srcCenterX = srcPos.x + CARD_WIDTH / 2
  const tgtCenterX = tgtPos.x + CARD_WIDTH / 2

  let sx: number, sy: number, tx: number, ty: number

  if (srcCenterX <= tgtCenterX) {
    sx = srcPos.x + CARD_WIDTH
    tx = tgtPos.x
  } else {
    sx = srcPos.x
    tx = tgtPos.x + CARD_WIDTH
  }

  sy = srcPos.y + srcFieldY
  ty = tgtPos.y + tgtFieldY

  // Bezier control points
  const dx = Math.abs(tx - sx)
  const cpOffset = Math.max(60, dx * 0.4)
  const cp1x = sx < tx ? sx + cpOffset : sx - cpOffset
  const cp2x = sx < tx ? tx - cpOffset : tx + cpOffset

  const isHighlighted =
    hoveredTable === rel.sourceTable || hoveredTable === rel.targetTable

  const strokeColor = isHighlighted
    ? 'rgba(139, 92, 246, 0.85)'
    : 'rgba(148, 163, 184, 0.25)'

  const strokeWidth = isHighlighted ? 2 : 1.2

  return (
    <g>
      <path
        d={`M ${sx} ${sy} C ${cp1x} ${sy}, ${cp2x} ${ty}, ${tx} ${ty}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={rel.type === 'many2many' ? '6 3' : undefined}
        style={{ transition: 'stroke 0.2s, stroke-width 0.2s' }}
      />
      {/* Source dot */}
      <circle cx={sx} cy={sy} r={3} fill={strokeColor} style={{ transition: 'fill 0.2s' }} />
      {/* Target arrow */}
      <circle cx={tx} cy={ty} r={3} fill={strokeColor} style={{ transition: 'fill 0.2s' }} />
      {isHighlighted && (
        <polygon
          points={
            sx < tx
              ? `${tx - 8},${ty - 5} ${tx},${ty} ${tx - 8},${ty + 5}`
              : `${tx + 8},${ty - 5} ${tx},${ty} ${tx + 8},${ty + 5}`
          }
          fill={strokeColor}
          style={{ transition: 'fill 0.2s' }}
        />
      )}
    </g>
  )
}

// ── Entity Card Component ──

function EntityCard({
  model,
  position,
  compact,
  relationships,
  searchTerm,
  hoveredTable,
  onHover,
  onDragStart,
  highlightedTables,
}: {
  model: ModelDef
  position: EntityPosition
  compact: boolean
  relationships: Relationship[]
  searchTerm: string
  hoveredTable: string | null
  onHover: (table: string | null) => void
  onDragStart: (table: string, e: React.MouseEvent) => void
  highlightedTables: Set<string>
}) {
  const relCount = relationships.filter(
    (r) => r.sourceTable === model.tableName || r.targetTable === model.tableName,
  ).length

  const isSearchMatch =
    searchTerm &&
    (model.tableName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      model.className.toLowerCase().includes(searchTerm.toLowerCase()))

  const isHovered = hoveredTable === model.tableName
  const isRelatedToHovered = hoveredTable ? highlightedTables.has(model.tableName) : false
  const isDimmed = hoveredTable && !isHovered && !isRelatedToHovered

  return (
    <div
      className={cn(
        'absolute select-none rounded-lg border shadow-lg transition-all duration-200',
        'bg-card border-border',
        isHovered && 'ring-2 ring-purple-500/60 border-purple-500/40 shadow-purple-500/20 shadow-xl z-20',
        isRelatedToHovered && !isHovered && 'ring-1 ring-indigo-500/30 border-indigo-400/30 z-10',
        isDimmed && 'opacity-30',
        isSearchMatch && 'ring-2 ring-yellow-400/70 border-yellow-400/50',
        !isDimmed && !isHovered && !isRelatedToHovered && 'hover:border-muted-foreground/40',
      )}
      style={{
        left: position.x,
        top: position.y,
        width: CARD_WIDTH,
        transition: 'opacity 0.2s, box-shadow 0.2s',
      }}
      onMouseEnter={() => onHover(model.tableName)}
      onMouseLeave={() => onHover(null)}
      onMouseDown={(e) => {
        if (e.button === 0) onDragStart(model.tableName, e)
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border rounded-t-lg bg-muted/30">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="font-semibold text-sm text-foreground truncate">{model.tableName}</span>
        </div>
        {relCount > 0 && (
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <Link2 className="h-3 w-3 text-emerald-400" />
            <span className="text-xs font-medium text-emerald-400">{relCount}</span>
          </div>
        )}
      </div>

      {/* Fields */}
      {!compact && (
        <div className="py-1 max-h-[400px] overflow-y-auto scrollbar-thin">
          {model.fields.map((field) => {
            const ref = parseReference(field.reference)
            const isPK = field.name === 'id' || (field.type === 'uuid' && field.name === 'id')
            const isFK = !!ref

            return (
              <div
                key={field.name}
                className={cn(
                  'flex items-center justify-between px-3 py-1 text-xs group',
                  'hover:bg-muted/40 transition-colors',
                )}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {isPK && <KeyRound className="h-3 w-3 text-amber-400 shrink-0" />}
                  {isFK && !isPK && <Link className="h-3 w-3 text-indigo-400 shrink-0" />}
                  {!isPK && !isFK && <span className="w-3 shrink-0" />}
                  <span
                    className={cn(
                      'truncate',
                      field.required ? 'text-foreground font-medium' : 'text-muted-foreground',
                    )}
                  >
                    {field.name}
                  </span>
                  {field.required && <span className="text-red-400 text-[10px]">*</span>}
                </div>
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded text-[10px] font-medium text-white shrink-0 ml-2',
                    getTypeColor(field.type),
                  )}
                >
                  {field.type}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* Compact mode field count */}
      {compact && (
        <div className="px-3 py-2 text-xs text-muted-foreground">
          {model.fields.length} fields
        </div>
      )}
    </div>
  )
}

// ── Main ERD Viewer ──

function ERDViewer({ token }: ERDViewerProps) {
  const [models, setModels] = useState<ModelDef[]>([])
  const [relationships, setRelationships] = useState<Relationship[]>([])
  const [positions, setPositions] = useState<Record<string, EntityPosition>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Canvas state
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(0.7)
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })

  // Interaction state
  const [hoveredTable, setHoveredTable] = useState<string | null>(null)
  const [draggingTable, setDraggingTable] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [searchTerm, setSearchTerm] = useState('')
  const [compact, setCompact] = useState(false)
  const [moduleFilter, setModuleFilter] = useState<string>('all')

  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)

  // ── Data Loading ──

  useEffect(() => {
    loadModels()
  }, [])

  const loadModels = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/database/models', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(`Failed to fetch models: ${res.status}`)
      const data = await res.json()
      if (!data.success) throw new Error(data.error || 'Unknown error')

      const modelList: ModelDef[] = data.data || []
      const rels = buildRelationships(modelList)
      setModels(modelList)
      setRelationships(rels)

      // Load saved positions or compute layout
      const saved = loadPositions()
      if (saved && Object.keys(saved).length > 0) {
        // Merge saved with new models that may not have positions
        const layout = computeGridLayout(modelList, rels, false)
        const merged = { ...layout, ...saved }
        setPositions(merged)
      } else {
        const layout = computeGridLayout(modelList, rels, false)
        setPositions(layout)
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // ── Save positions on change ──

  useEffect(() => {
    if (Object.keys(positions).length > 0) {
      savePositions(positions)
    }
  }, [positions])

  // ── Derived data ──

  const moduleGroups = useMemo(() => {
    const groups = new Map<string, number>()
    for (const m of models) {
      const prefix = getModulePrefix(m.tableName)
      groups.set(prefix, (groups.get(prefix) || 0) + 1)
    }
    return Array.from(groups.entries()).sort((a, b) => b[1] - a[1])
  }, [models])

  const filteredModels = useMemo(() => {
    let result = models
    if (moduleFilter !== 'all') {
      result = result.filter((m) => getModulePrefix(m.tableName) === moduleFilter)
    }
    return result
  }, [models, moduleFilter])

  const filteredRelationships = useMemo(() => {
    const tableSet = new Set(filteredModels.map((m) => m.tableName))
    return relationships.filter(
      (r) => tableSet.has(r.sourceTable) && tableSet.has(r.targetTable),
    )
  }, [filteredModels, relationships])

  const highlightedTables = useMemo(() => {
    const set = new Set<string>()
    if (!hoveredTable) return set
    set.add(hoveredTable)
    for (const r of relationships) {
      if (r.sourceTable === hoveredTable) set.add(r.targetTable)
      if (r.targetTable === hoveredTable) set.add(r.sourceTable)
    }
    return set
  }, [hoveredTable, relationships])

  const stats = useMemo(
    () => ({
      models: filteredModels.length,
      fields: filteredModels.reduce((sum, m) => sum + m.fields.length, 0),
      relationships: filteredRelationships.length,
    }),
    [filteredModels, filteredRelationships],
  )

  // ── Zoom handlers ──

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100))
  }, [])

  const handleFitToScreen = useCallback(() => {
    if (!containerRef.current || filteredModels.length === 0) return

    const container = containerRef.current.getBoundingClientRect()
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity

    for (const model of filteredModels) {
      const pos = positions[model.tableName]
      if (!pos) continue
      minX = Math.min(minX, pos.x)
      minY = Math.min(minY, pos.y)
      maxX = Math.max(maxX, pos.x + CARD_WIDTH)
      const cardH = compact
        ? CARD_HEADER_HEIGHT + CARD_PADDING * 2
        : CARD_HEADER_HEIGHT + model.fields.length * CARD_FIELD_HEIGHT + CARD_PADDING * 2
      maxY = Math.max(maxY, pos.y + cardH)
    }

    if (!isFinite(minX)) return

    const contentWidth = maxX - minX + 120
    const contentHeight = maxY - minY + 120
    const scaleX = (container.width - 40) / contentWidth
    const scaleY = (container.height - 120) / contentHeight
    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(scaleX, scaleY)))

    setPan({
      x: (container.width - contentWidth * newZoom) / 2 - minX * newZoom + 20,
      y: (container.height - contentHeight * newZoom) / 2 - minY * newZoom + 80,
    })
    setZoom(newZoom)
  }, [filteredModels, positions, compact])

  // ── Wheel zoom ──

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP
        setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round((z + delta) * 100) / 100)))
      } else {
        // Pan with scroll
        setPan((p) => ({
          x: p.x - e.deltaX,
          y: p.y - e.deltaY,
        }))
      }
    },
    [],
  )

  // ── Canvas pan ──

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvas === 'true') {
        setIsPanning(true)
        setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
      }
    },
    [pan],
  )

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isPanning) {
        setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y })
        return
      }

      if (draggingTable) {
        const rect = containerRef.current?.getBoundingClientRect()
        if (!rect) return
        const x = (e.clientX - rect.left - pan.x) / zoom - dragOffset.x
        const y = (e.clientY - rect.top - pan.y) / zoom - dragOffset.y
        setPositions((prev) => ({ ...prev, [draggingTable]: { x, y } }))
      }
    },
    [isPanning, panStart, draggingTable, dragOffset, pan, zoom],
  )

  const handleMouseUp = useCallback(() => {
    setIsPanning(false)
    setDraggingTable(null)
  }, [])

  // ── Card drag ──

  const handleCardDragStart = useCallback(
    (table: string, e: React.MouseEvent) => {
      e.stopPropagation()
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const pos = positions[table]
      if (!pos) return
      const mouseX = (e.clientX - rect.left - pan.x) / zoom
      const mouseY = (e.clientY - rect.top - pan.y) / zoom
      setDragOffset({ x: mouseX - pos.x, y: mouseY - pos.y })
      setDraggingTable(table)
    },
    [positions, pan, zoom],
  )

  // ── Recalculate layout ──

  const handleResetLayout = useCallback(() => {
    const layout = computeGridLayout(filteredModels, filteredRelationships, compact)
    setPositions((prev) => {
      const next = { ...prev }
      for (const [k, v] of Object.entries(layout)) next[k] = v
      return next
    })
    localStorage.removeItem(STORAGE_KEY)
  }, [filteredModels, filteredRelationships, compact])

  // ── Export placeholder ──

  const handleExport = useCallback(() => {
    // Placeholder: in production use html2canvas or canvas toDataURL
    alert('Export to PNG — coming soon. Use browser screenshot (Cmd+Shift+4) for now.')
  }, [])

  // ── Keyboard shortcuts ──

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '=' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); handleZoomIn() }
      if (e.key === '-' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); handleZoomOut() }
      if (e.key === '0' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); handleFitToScreen() }
      if (e.key === '/' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        document.getElementById('erd-search')?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleZoomIn, handleZoomOut, handleFitToScreen])

  // ── SVG dimensions ──

  const svgBounds = useMemo(() => {
    let maxX = 0, maxY = 0
    for (const model of filteredModels) {
      const pos = positions[model.tableName]
      if (!pos) continue
      maxX = Math.max(maxX, pos.x + CARD_WIDTH + 200)
      const h = compact
        ? CARD_HEADER_HEIGHT + CARD_PADDING * 2 + 40
        : CARD_HEADER_HEIGHT + model.fields.length * CARD_FIELD_HEIGHT + CARD_PADDING * 2 + 40
      maxY = Math.max(maxY, pos.y + h + 200)
    }
    return { width: Math.max(maxX, 2000), height: Math.max(maxY, 2000) }
  }, [filteredModels, positions, compact])

  // ── Render ──

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Loading database schema...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <AlertCircle className="h-10 w-10 text-destructive" />
          <p className="text-foreground font-medium">Failed to load models</p>
          <p className="text-muted-foreground text-sm">{error}</p>
          <button
            onClick={loadModels}
            className={cn(
              'px-4 py-2 rounded-md text-sm font-medium',
              'bg-primary text-primary-foreground hover:bg-primary/90',
            )}
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-background text-foreground overflow-hidden">
      {/* ── Top Toolbar ── */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/80 backdrop-blur-sm z-30 shrink-0">
        {/* Left: Stats */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <span className="font-semibold text-sm">ERD Viewer</span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-blue-500" />
              {stats.models} models
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
              {stats.fields} fields
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-purple-500" />
              {stats.relationships} relationships
            </span>
          </div>
        </div>

        {/* Center: Search */}
        <div className="flex items-center gap-2 flex-1 max-w-md mx-4">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              id="erd-search"
              type="text"
              placeholder="Search tables... (Ctrl+/)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={cn(
                'w-full pl-8 pr-3 py-1.5 text-xs rounded-md',
                'bg-muted/50 border border-border text-foreground placeholder:text-muted-foreground',
                'focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary/50',
              )}
            />
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex items-center gap-1.5">
          {/* Module filter */}
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className={cn(
              'h-7 px-2 text-xs rounded-md',
              'bg-muted/50 border border-border text-foreground',
              'focus:outline-none focus:ring-1 focus:ring-primary/50',
            )}
          >
            <option value="all">All modules</option>
            {moduleGroups.map(([prefix, count]) => (
              <option key={prefix} value={prefix}>
                {prefix} ({count})
              </option>
            ))}
          </select>

          <div className="w-px h-5 bg-border mx-1" />

          {/* Compact toggle */}
          <button
            onClick={() => setCompact(!compact)}
            title={compact ? 'Show field details' : 'Compact mode'}
            className={cn(
              'p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors',
              compact && 'text-primary bg-primary/10',
            )}
          >
            {compact ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          {/* Reset layout */}
          <button
            onClick={handleResetLayout}
            title="Reset layout"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>

          <div className="w-px h-5 bg-border mx-1" />

          {/* Zoom controls */}
          <button
            onClick={handleZoomOut}
            title="Zoom out"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="text-xs text-muted-foreground w-10 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            title="Zoom in"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleFitToScreen}
            title="Fit to screen"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <div className="w-px h-5 bg-border mx-1" />

          {/* Export */}
          <button
            onClick={handleExport}
            title="Export as PNG"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ── Canvas ── */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
        style={{
          cursor: isPanning ? 'grabbing' : draggingTable ? 'grabbing' : 'grab',
          background: 'var(--background)',
        }}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        {/* Dot grid pattern */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 0 }}
        >
          <defs>
            <pattern
              id="dot-grid"
              x={pan.x % (DOT_GAP * zoom)}
              y={pan.y % (DOT_GAP * zoom)}
              width={DOT_GAP * zoom}
              height={DOT_GAP * zoom}
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx={DOT_SIZE * zoom}
                cy={DOT_SIZE * zoom}
                r={DOT_SIZE * zoom}
                fill="rgba(148, 163, 184, 0.15)"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dot-grid)" />
        </svg>

        {/* Transformed canvas layer */}
        <div
          ref={canvasRef}
          data-canvas="true"
          className="absolute origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            width: svgBounds.width,
            height: svgBounds.height,
          }}
        >
          {/* SVG relationship lines */}
          <svg
            className="absolute inset-0 pointer-events-none"
            width={svgBounds.width}
            height={svgBounds.height}
            style={{ zIndex: 0 }}
          >
            <defs>
              <marker
                id="arrow-default"
                viewBox="0 0 10 8"
                refX="9"
                refY="4"
                markerWidth="8"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 4 L 0 8 z" fill="rgba(148, 163, 184, 0.25)" />
              </marker>
              <marker
                id="arrow-highlight"
                viewBox="0 0 10 8"
                refX="9"
                refY="4"
                markerWidth="8"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 4 L 0 8 z" fill="rgba(139, 92, 246, 0.85)" />
              </marker>
            </defs>
            {filteredRelationships.map((rel) => (
              <RelationshipLine
                key={rel.id}
                rel={rel}
                positions={positions}
                models={filteredModels}
                compact={compact}
                zoom={zoom}
                hoveredTable={hoveredTable}
              />
            ))}
          </svg>

          {/* Entity cards */}
          {filteredModels.map((model) => {
            const pos = positions[model.tableName]
            if (!pos) return null
            return (
              <EntityCard
                key={model.tableName}
                model={model}
                position={pos}
                compact={compact}
                relationships={filteredRelationships}
                searchTerm={searchTerm}
                hoveredTable={hoveredTable}
                onHover={setHoveredTable}
                onDragStart={handleCardDragStart}
                highlightedTables={highlightedTables}
              />
            )
          })}
        </div>

        {/* ── Minimap ── */}
        <Minimap
          models={filteredModels}
          positions={positions}
          compact={compact}
          pan={pan}
          zoom={zoom}
          containerRef={containerRef}
          onNavigate={(newPan) => setPan(newPan)}
        />

        {/* ── Legend ── */}
        <div className="absolute bottom-4 left-4 z-20 bg-card/90 backdrop-blur-sm border border-border rounded-lg p-3 text-xs">
          <p className="font-medium text-foreground mb-2">Field Types</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {Object.entries(TYPE_COLORS).map(([type, color]) => (
              <div key={type} className="flex items-center gap-1.5">
                <span className={cn('w-2.5 h-2.5 rounded-sm', color)} />
                <span className="text-muted-foreground">{type}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 pt-2 border-t border-border flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <KeyRound className="h-3 w-3 text-amber-400" />
              <span className="text-muted-foreground">Primary Key</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Link className="h-3 w-3 text-indigo-400" />
              <span className="text-muted-foreground">Foreign Key</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Minimap Component ──

function Minimap({
  models,
  positions,
  compact,
  pan,
  zoom,
  containerRef,
  onNavigate,
}: {
  models: ModelDef[]
  positions: Record<string, EntityPosition>
  compact: boolean
  pan: { x: number; y: number }
  zoom: number
  containerRef: React.RefObject<HTMLDivElement | null>
  onNavigate: (pan: { x: number; y: number }) => void
}) {
  const MINIMAP_W = 180
  const MINIMAP_H = 120

  const bounds = useMemo(() => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const m of models) {
      const pos = positions[m.tableName]
      if (!pos) continue
      minX = Math.min(minX, pos.x)
      minY = Math.min(minY, pos.y)
      maxX = Math.max(maxX, pos.x + CARD_WIDTH)
      const h = compact
        ? CARD_HEADER_HEIGHT + 40
        : CARD_HEADER_HEIGHT + m.fields.length * CARD_FIELD_HEIGHT + 16
      maxY = Math.max(maxY, pos.y + h)
    }
    if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 2000, maxY: 1500 }
    const pad = 100
    return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad }
  }, [models, positions, compact])

  const scaleX = MINIMAP_W / (bounds.maxX - bounds.minX)
  const scaleY = MINIMAP_H / (bounds.maxY - bounds.minY)
  const scale = Math.min(scaleX, scaleY)

  const containerRect = containerRef.current?.getBoundingClientRect()
  const viewW = containerRect ? containerRect.width / zoom : 0
  const viewH = containerRect ? containerRect.height / zoom : 0

  const viewportX = (-pan.x / zoom - bounds.minX) * scale
  const viewportY = (-pan.y / zoom - bounds.minY) * scale
  const viewportW = viewW * scale
  const viewportH = viewH * scale

  const handleMinimapClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const clickX = e.clientX - rect.left
      const clickY = e.clientY - rect.top

      const worldX = clickX / scale + bounds.minX
      const worldY = clickY / scale + bounds.minY

      const newPanX = -(worldX - viewW / 2) * zoom
      const newPanY = -(worldY - viewH / 2) * zoom
      onNavigate({ x: newPanX, y: newPanY })
    },
    [scale, bounds, viewW, viewH, zoom, onNavigate],
  )

  if (models.length === 0) return null

  return (
    <div className="absolute bottom-4 right-4 z-20 bg-card/90 backdrop-blur-sm border border-border rounded-lg overflow-hidden shadow-lg">
      <svg
        width={MINIMAP_W}
        height={MINIMAP_H}
        className="cursor-crosshair"
        onClick={handleMinimapClick}
      >
        <rect width={MINIMAP_W} height={MINIMAP_H} fill="var(--background)" opacity={0.8} />
        {/* Entity rectangles */}
        {models.map((m) => {
          const pos = positions[m.tableName]
          if (!pos) return null
          const x = (pos.x - bounds.minX) * scale
          const y = (pos.y - bounds.minY) * scale
          const w = CARD_WIDTH * scale
          const h = (compact ? 44 : Math.min(200, CARD_HEADER_HEIGHT + m.fields.length * CARD_FIELD_HEIGHT)) * scale
          return (
            <rect
              key={m.tableName}
              x={x}
              y={y}
              width={Math.max(w, 2)}
              height={Math.max(h, 1)}
              fill="rgba(139, 92, 246, 0.5)"
              rx={1}
            />
          )
        })}
        {/* Viewport rectangle */}
        <rect
          x={viewportX}
          y={viewportY}
          width={viewportW}
          height={viewportH}
          fill="none"
          stroke="rgba(139, 92, 246, 0.8)"
          strokeWidth={1.5}
          rx={1}
        />
      </svg>
    </div>
  )
}

// ── Exports ──

export const fullPage = true
export default ERDViewer
