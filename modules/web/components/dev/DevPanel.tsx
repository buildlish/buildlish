import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDevModeStore, type PanelPosition } from '@/stores/devmode'
import {
  X, Copy, Check, ChevronDown, ChevronUp, GripVertical,
  Database, Globe, Workflow, Zap, Shield, Play, Loader2,
  PanelBottom, PanelRight, Move, Code2, FileText,
  FileCode2, Cable, Webhook as WebhookIcon, Video, ExternalLink,
} from 'lucide-react'
import { ComponentInspector } from './ComponentInspector'

// ── Types ──

interface DevPanelProps {
  model: string
  token: string
}

interface ModelInfo {
  className: string
  tableName: string
  options: {
    tableName: string
    timestamps: boolean
    softDelete: boolean
    multiTenant: boolean
    audit: boolean
    acl: boolean
    cache: boolean
  }
  fields: Record<string, {
    type: string
    required: boolean
    unique: boolean
    primary: boolean
    virtual: boolean
    translate: boolean
    compute: string | null
    depends: string[] | null
    reference: { table: string; field?: string } | null
    enum: string[] | null
    selection: [string, string][] | null
    default: string | null
  }>
  endpoints: Array<{ method: string; path: string; description: string }>
  webEndpoints: Array<{ method: string; path: string; description: string }>
  graphqlSchema: string
  soap: {
    wsdlUrl: string
    endpoint: string
    operations: Array<{ name: string; description: string }>
    sampleEnvelope: string
  }
  grpc: {
    service: string
    rpc: string
    protoPath: string
    defaultPort: string
    operations: Array<{ op: string; payload: string }>
    sampleCall: string
  }
  webhook: {
    eventBus: string
    modelEvents: Array<{ event: string; description: string }>
    signatureHeader: string
    signatureFormat: string
    manageUrl: string
    subscribeHint: string
  }
  webrtc: {
    namespace: string
    transport: string
    clientEvents: Array<{ name: string; payload: string; direction: string }>
    serverEvents: Array<{ name: string; payload: string; direction: string }>
    iceServersEnv: string
    sampleClient: string
  }
  workflow: {
    field: string
    states: Record<string, any>
    transitions: Array<{ from: string; to: string; label: string; groups?: string[] }>
  } | null
  actions: Record<string, { label: string; method: string; confirm?: string; multi?: boolean; states?: string[]; groups?: string[] }>
  onchange: Record<string, string>
}

// ── Constants ──

const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  POST: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  PUT: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  PATCH: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  DELETE: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
}

const POSITION_ICONS: Record<PanelPosition, React.ElementType> = {
  bottom: PanelBottom,
  right: PanelRight,
  float: Move,
}

const POSITION_CYCLE: PanelPosition[] = ['bottom', 'right', 'float']
const HEADER_HEIGHT = 40
const TABS_BAR_HEIGHT = 44 // tab list + padding

// ── Helpers ──

/** Prevent scroll from leaking to parent document */
function stopScroll(e: React.WheelEvent) {
  e.stopPropagation()
}

// ── Small Components ──

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors"
      onClick={() => {
        navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
    </button>
  )
}

function CodeBlock({ children, language }: { children: string; language?: string }) {
  return (
    <div className="relative group">
      <div className="absolute top-1 end-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <CopyButton text={children} />
      </div>
      {language && (
        <div className="text-[10px] uppercase text-muted-foreground font-mono mb-1">{language}</div>
      )}
      <pre className="text-[11px] font-mono whitespace-pre overflow-x-auto bg-muted/40 rounded p-2 border">
        {children}
      </pre>
    </div>
  )
}

function EndpointList({ endpoints }: { endpoints: Array<{ method: string; path: string; description: string }> }) {
  return (
    <div className="space-y-1">
      {endpoints.map((ep, i) => (
        <div key={i} className="flex items-center gap-2 text-xs font-mono group">
          <span className={`inline-block w-14 text-center rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${METHOD_COLORS[ep.method]}`}>
            {ep.method}
          </span>
          <span className="text-foreground truncate">{ep.path}</span>
          <CopyButton text={ep.path} />
          <span className="text-muted-foreground ms-auto hidden group-hover:inline text-[11px] shrink-0">{ep.description}</span>
        </div>
      ))}
    </div>
  )
}

/** Scrollable container with scroll isolation */
function ScrollPane({ children, className = '', style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={`overflow-auto ${className}`}
      style={{ overscrollBehavior: 'contain', ...style }}
      onWheel={stopScroll}
    >
      {children}
    </div>
  )
}

// ── Draggable Splitter (matches SidebarRail design) ──

function DragSplitter({
  direction,
  onDrag,
}: {
  direction: 'horizontal' | 'vertical'
  onDrag: (delta: number) => void
}) {
  const dragRef = useRef<{ startPos: number } | null>(null)

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragRef.current = { startPos: direction === 'horizontal' ? e.clientX : e.clientY }

    // Match sidebar: set body cursor during drag
    document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return
      const currentPos = direction === 'horizontal' ? ev.clientX : ev.clientY
      const delta = currentPos - dragRef.current.startPos
      dragRef.current.startPos = currentPos
      onDrag(delta)
    }
    const onUp = () => {
      dragRef.current = null
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [direction, onDrag])

  // SidebarRail-style: wide grab area + thin pseudo-line, visible idle + stronger hover
  const cls = direction === 'horizontal'
    ? 'relative w-4 shrink-0 cursor-col-resize transition-all ease-linear after:absolute after:inset-y-0 after:start-1/2 after:w-[2px] after:bg-border hover:after:bg-primary/40'
    : 'relative h-4 shrink-0 cursor-row-resize transition-all ease-linear after:absolute after:inset-x-0 after:top-1/2 after:h-[2px] after:bg-border hover:after:bg-primary/40'

  return <div className={cls} onMouseDown={onMouseDown} title="Drag to resize" />
}

// ── GraphQL Runner Component ──

function GraphQLRunner({ model, token, contentHeight }: { model: string; token: string; contentHeight: number }) {
  const [query, setQuery] = useState('')
  const [variables, setVariables] = useState('')
  const [result, setResult] = useState<string>('')
  const [running, setRunning] = useState(false)
  const [showSchema, setShowSchema] = useState(false)
  const [fullSchema, setFullSchema] = useState<string | null>(null)
  const [schemaLoading, setSchemaLoading] = useState(false)
  // Split ratio: fraction of space for the editor (0 to 1)
  const [splitRatio, setSplitRatio] = useState(0.5)
  const containerRef = useRef<HTMLDivElement>(null)

  // Generate placeholder query for the current model
  useEffect(() => {
    if (!model) return
    setQuery(`query {\n  all_${model}(limit: 5) {\n    id\n  }\n}`)
    setResult('')
  }, [model])

  const executeQuery = async () => {
    if (!query.trim()) return
    setRunning(true)
    setResult('')
    try {
      let vars: Record<string, any> | undefined
      if (variables.trim()) {
        try {
          vars = JSON.parse(variables)
        } catch {
          setResult(JSON.stringify({ errors: [{ message: 'Invalid JSON in variables' }] }, null, 2))
          setRunning(false)
          return
        }
      }
      const res = await fetch('/api/dev/graphql', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables: vars }),
      })
      const json = await res.json()
      setResult(JSON.stringify(json, null, 2))
    } catch (e: any) {
      setResult(JSON.stringify({ errors: [{ message: e.message }] }, null, 2))
    } finally {
      setRunning(false)
    }
  }

  const loadSchema = async () => {
    if (fullSchema) {
      setShowSchema(!showSchema)
      return
    }
    setSchemaLoading(true)
    try {
      const res = await fetch('/api/dev/graphql/schema', {
        headers: { 'Authorization': `Bearer ${token}` },
      })
      const json = await res.json()
      if (json.success) {
        setFullSchema(json.schema)
        setShowSchema(true)
      }
    } catch {
      // ignore
    } finally {
      setSchemaLoading(false)
    }
  }

  const onEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      const ta = e.currentTarget
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const val = ta.value
      ta.value = val.substring(0, start) + '  ' + val.substring(end)
      ta.selectionStart = ta.selectionEnd = start + 2
      setQuery(ta.value)
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      executeQuery()
    }
  }

  const onSplitDrag = useCallback((delta: number) => {
    const el = containerRef.current
    if (!el) return
    const totalWidth = el.offsetWidth
    if (totalWidth <= 0) return
    setSplitRatio((prev) => Math.max(0.15, Math.min(0.85, prev + delta / totalWidth)))
  }, [])

  const toolbarH = 33
  const bodyH = Math.max(60, contentHeight - toolbarH)

  if (showSchema && fullSchema) {
    return (
      <div style={{ height: contentHeight }}>
        <div className="flex items-center gap-2 px-2 py-1.5 border-b" style={{ height: toolbarH }}>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">Full GraphQL Schema</h4>
          <div className="ms-auto flex items-center gap-1">
            <CopyButton text={fullSchema} />
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setShowSchema(false)}>
              Back to Runner
            </Button>
          </div>
        </div>
        <ScrollPane className="p-3" style={{ height: bodyH }}>
          <pre className="text-xs font-mono whitespace-pre leading-relaxed">{fullSchema}</pre>
        </ScrollPane>
      </div>
    )
  }

  const editorW = `${splitRatio * 100}%`
  const resultW = `${(1 - splitRatio) * 100}%`

  return (
    <div style={{ height: contentHeight }}>
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-2 py-1.5 border-b flex-wrap" style={{ height: toolbarH }}>
        <Button
          size="sm"
          className="h-6 text-xs gap-1"
          onClick={executeQuery}
          disabled={running || !query.trim()}
        >
          {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
          {running ? 'Running...' : 'Run'}
        </Button>
        <span className="text-[10px] text-muted-foreground hidden sm:inline">Ctrl+Enter</span>
        <div className="ms-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-xs gap-1"
            onClick={loadSchema}
            disabled={schemaLoading}
          >
            {schemaLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileText className="h-3 w-3" />}
            Schema
          </Button>
        </div>
      </div>

      {/* Editor + Splitter + Result */}
      <div ref={containerRef} className="flex" style={{ height: bodyH }}>
        {/* Query editor */}
        <div className="flex flex-col min-w-0" style={{ width: editorW }}>
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onEditorKeyDown}
            onWheel={stopScroll}
            className="flex-1 min-h-0 resize-none bg-transparent text-xs font-mono p-2 outline-none placeholder:text-muted-foreground/50"
            style={{ overscrollBehavior: 'contain' }}
            placeholder="Enter your GraphQL query..."
            spellCheck={false}
          />
          <details className="border-t shrink-0">
            <summary className="text-[10px] text-muted-foreground px-2 py-1 cursor-pointer hover:text-foreground select-none">
              Variables (JSON)
            </summary>
            <textarea
              value={variables}
              onChange={(e) => setVariables(e.target.value)}
              onWheel={stopScroll}
              className="w-full resize-none bg-muted/30 text-xs font-mono p-2 outline-none h-16"
              style={{ overscrollBehavior: 'contain' }}
              placeholder='{ "key": "value" }'
              spellCheck={false}
            />
          </details>
        </div>

        {/* Draggable splitter */}
        <DragSplitter direction="horizontal" onDrag={onSplitDrag} />

        {/* Result pane */}
        <div
          className="min-w-0 overflow-auto bg-muted/20 p-2"
          style={{ width: resultW, overscrollBehavior: 'contain' }}
          onWheel={stopScroll}
        >
          {result ? (
            <pre className="text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">{result}</pre>
          ) : (
            <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
              Run a query to see results
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main Component ──

export const DevPanel: React.FC<DevPanelProps> = ({ model, token }) => {
  const {
    panelOpen, setPanelOpen,
    position, setPosition,
    height, setHeight,
    width, setWidth,
    floatX, floatY, setFloatPos,
  } = useDevModeStore()
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const resizeRef = useRef<{ startPos: number; origSize: number } | null>(null)

  // Fetch model info
  useEffect(() => {
    if (!panelOpen || !model) return
    setLoading(true)
    setError(null)

    fetch(`/api/dev/model/${model}`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((result) => {
        if (result.success) setInfo(result.data)
        else {
          // The dev-model endpoint may return either `error: "string"` or
          // a structured `error: {code, message}`. Both must collapse to a
          // string before reaching the JSX-child boundary.
          const err = result.error
          const msg = !err
            ? 'Failed to load'
            : typeof err === 'string'
              ? err
              : (err.message || JSON.stringify(err))
          setError(msg)
        }
      })
      .catch((e) => setError(e?.message || String(e)))
      .finally(() => setLoading(false))
  }, [model, token, panelOpen])

  // Drag handlers for floating mode
  const onDragStart = useCallback((e: React.MouseEvent) => {
    if (position !== 'float') return
    e.preventDefault()
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: floatX, origY: floatY }

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return
      setFloatPos(
        Math.max(0, dragRef.current.origX + (ev.clientX - dragRef.current.startX)),
        Math.max(0, dragRef.current.origY + (ev.clientY - dragRef.current.startY))
      )
    }
    const onUp = () => {
      dragRef.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [position, floatX, floatY, setFloatPos])

  // Resize handlers
  const onResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const isVertical = position === 'bottom' || position === 'float'
    resizeRef.current = {
      startPos: isVertical ? e.clientY : e.clientX,
      origSize: isVertical ? height : width,
    }

    // Match sidebar: set body cursor during resize
    document.body.style.cursor = isVertical ? 'row-resize' : 'col-resize'
    document.body.style.userSelect = 'none'

    const onMove = (ev: MouseEvent) => {
      if (!resizeRef.current) return
      if (isVertical) {
        setHeight(resizeRef.current.origSize + (resizeRef.current.startPos - ev.clientY))
      } else {
        setWidth(resizeRef.current.origSize + (resizeRef.current.startPos - ev.clientX))
      }
    }
    const onUp = () => {
      resizeRef.current = null
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [position, height, width, setHeight, setWidth])

  if (!panelOpen) return null

  const cyclePosition = () => {
    const idx = POSITION_CYCLE.indexOf(position)
    const next = POSITION_CYCLE[(idx + 1) % POSITION_CYCLE.length] ?? 'bottom'
    setPosition(next)
  }

  const PositionIcon = POSITION_ICONS[position]

  // On very small screens force bottom mode
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640
  const effectivePos = isMobile && position !== 'bottom' ? 'bottom' : position

  // Compute panel dimensions
  const panelHeight = isMobile ? Math.min(height, 300) : height
  const panelWidth = isMobile ? undefined : width

  // Container positioning
  const containerStyle: React.CSSProperties = { overscrollBehavior: 'contain' }

  if (effectivePos === 'bottom') {
    containerStyle.height = collapsed ? HEADER_HEIGHT : panelHeight
  } else if (effectivePos === 'right') {
    containerStyle.right = 0
    containerStyle.width = collapsed ? HEADER_HEIGHT : panelWidth
  } else {
    containerStyle.left = floatX
    containerStyle.top = floatY
    containerStyle.width = Math.min(width, typeof window !== 'undefined' ? window.innerWidth - 16 : 800)
    containerStyle.height = collapsed ? HEADER_HEIGHT : panelHeight
  }

  const positionClasses: Record<PanelPosition, string> = {
    bottom: 'fixed bottom-0 inset-x-0 border-t',
    right: 'fixed top-0 bottom-0 border-s',
    float: 'fixed rounded-lg border',
  }

  const containerClass = `z-50 border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-lg relative ${positionClasses[effectivePos]}`

  // Height available for tab content (panel height minus header minus tab bar)
  const contentAreaHeight = (effectivePos === 'right' && !collapsed)
    ? (typeof window !== 'undefined' ? window.innerHeight : 600) - HEADER_HEIGHT - TABS_BAR_HEIGHT
    : panelHeight - HEADER_HEIGHT - TABS_BAR_HEIGHT

  const isRightDock = effectivePos === 'right'

  return (
    <div
      ref={panelRef}
      className={containerClass}
      style={containerStyle}
      onWheel={stopScroll}
    >
      {/* ── Resize handle: visible idle line + stronger hover color ── */}
      {!collapsed && (
        <div
          onMouseDown={onResizeStart}
          title="Drag to resize"
          className={
            isRightDock
              ? 'absolute inset-y-0 start-0 w-4 -translate-x-1/2 cursor-col-resize z-20 transition-all ease-linear after:absolute after:inset-y-0 after:start-1/2 after:w-[2px] after:bg-border hover:after:bg-primary/40'
              : 'absolute -top-2 inset-x-0 h-4 cursor-row-resize z-20 transition-all ease-linear after:absolute after:inset-x-0 after:top-1/2 after:h-[2px] after:bg-border hover:after:bg-primary/40'
          }
        />
      )}

      {/* ── Header bar ── */}
      <div
        className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 border-b shrink-0 select-none ${effectivePos === 'float' ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={{ height: HEADER_HEIGHT }}
        onMouseDown={effectivePos === 'float' ? onDragStart : undefined}
      >
        {effectivePos === 'float' && (
          <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
        <Database className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="text-sm font-medium hidden sm:inline">Dev Panel</span>
        <span className="text-sm font-medium sm:hidden">Dev</span>
        {info && (
          <>
            <Separator orientation="vertical" className="h-4 hidden sm:block" />
            <Badge variant="outline" className="text-[10px] sm:text-xs font-mono">{info.className}</Badge>
            <Badge variant="secondary" className="text-[10px] sm:text-xs font-mono hidden sm:inline-flex">{info.tableName}</Badge>
          </>
        )}
        <div className="ms-auto flex items-center gap-0.5 sm:gap-1">
          {!isMobile && (
            <Button variant="ghost" size="icon" className="h-7 w-7" title={`Position: ${position}`} onClick={cyclePosition}>
              <PositionIcon className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPanelOpen(false)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* ── Content ── */}
      {!collapsed && (
        <PanelContent
          info={info}
          loading={loading}
          error={error}
          token={token}
          contentHeight={contentAreaHeight}
        />
      )}
    </div>
  )
}

// ── Content (separated to keep main component clean) ──

function PanelContent({
  info, loading, error, token, contentHeight,
}: {
  info: ModelInfo | null
  loading: boolean
  error: string | null
  token: string
  contentHeight: number
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
        Loading model info...
      </div>
    )
  }
  if (error) {
    return (
      <div className="flex items-center justify-center h-32 text-destructive text-sm">
        {error}
      </div>
    )
  }
  if (!info) return null

  // Height for scrollable tab content
  const scrollH = Math.max(60, contentHeight)

  return (
    <Tabs defaultValue="rest" className="px-2 sm:px-3 pt-2">
      <div className="overflow-x-auto shrink-0 -mx-2 sm:-mx-3 px-2 sm:px-3 pb-1" style={{ overscrollBehavior: 'contain' }}>
        <TabsList className="h-8 w-max">
          <TabsTrigger value="rest" className="text-xs h-7">
            <Globe className="h-3 w-3 me-1 hidden sm:inline-block" />
            REST
          </TabsTrigger>
          <TabsTrigger value="web" className="text-xs h-7">
            <Database className="h-3 w-3 me-1 hidden sm:inline-block" />
            Web
          </TabsTrigger>
          <TabsTrigger value="graphql" className="text-xs h-7">
            <Code2 className="h-3 w-3 me-1 hidden sm:inline-block" />
            GraphQL
          </TabsTrigger>
          <TabsTrigger value="soap" className="text-xs h-7">
            <FileCode2 className="h-3 w-3 me-1 hidden sm:inline-block" />
            SOAP
          </TabsTrigger>
          <TabsTrigger value="grpc" className="text-xs h-7">
            <Cable className="h-3 w-3 me-1 hidden sm:inline-block" />
            gRPC
          </TabsTrigger>
          <TabsTrigger value="webhook" className="text-xs h-7">
            <WebhookIcon className="h-3 w-3 me-1 hidden sm:inline-block" />
            Webhook
          </TabsTrigger>
          <TabsTrigger value="webrtc" className="text-xs h-7">
            <Video className="h-3 w-3 me-1 hidden sm:inline-block" />
            WebRTC
          </TabsTrigger>
          <TabsTrigger value="fields" className="text-xs h-7">
            <Database className="h-3 w-3 me-1 hidden sm:inline-block" />
            Fields
            <span className="hidden sm:inline ms-1">({Object.keys(info.fields).length})</span>
          </TabsTrigger>
          <TabsTrigger value="options" className="text-xs h-7">
            <Shield className="h-3 w-3 me-1 hidden sm:inline-block" />
            Options
          </TabsTrigger>
          {(info.workflow || Object.keys(info.actions).length > 0 || Object.keys(info.onchange).length > 0) && (
            <TabsTrigger value="behavior" className="text-xs h-7">
              <Zap className="h-3 w-3 me-1 hidden sm:inline-block" />
              Behavior
            </TabsTrigger>
          )}
          <TabsTrigger value="components" className="text-xs h-7">
            <Workflow className="h-3 w-3 me-1 hidden sm:inline-block" />
            Components
          </TabsTrigger>
        </TabsList>
      </div>

      {/* REST v1 */}
      <TabsContent value="rest" className="mt-1">
        <ScrollPane style={{ height: scrollH }}>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-2">REST API v1</h4>
          <EndpointList endpoints={info.endpoints} />
        </ScrollPane>
      </TabsContent>

      {/* Web Data */}
      <TabsContent value="web" className="mt-1">
        <ScrollPane style={{ height: scrollH }}>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-2">Web Data API</h4>
          <EndpointList endpoints={info.webEndpoints} />
        </ScrollPane>
      </TabsContent>

      {/* GraphQL Runner */}
      <TabsContent value="graphql" className="mt-0">
        <GraphQLRunner model={info.tableName} token={token} contentHeight={scrollH} />
      </TabsContent>

      {/* SOAP */}
      <TabsContent value="soap" className="mt-1">
        <ScrollPane className="space-y-3" style={{ height: scrollH }}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase">SOAP 1.1 Service</h4>
            <a
              href={info.soap.wsdlUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
            >
              View WSDL <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="inline-block w-14 text-center rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
              POST
            </span>
            <span className="text-foreground truncate">{info.soap.endpoint}</span>
            <CopyButton text={info.soap.endpoint} />
          </div>

          <div>
            <h5 className="text-[10px] uppercase text-muted-foreground font-mono mb-1">Operations</h5>
            <div className="space-y-1">
              {info.soap.operations.map((op) => (
                <div key={op.name} className="flex items-center gap-2 text-xs font-mono">
                  <span className="font-medium">{op.name}</span>
                  <span className="text-muted-foreground text-[11px]">— {op.description}</span>
                </div>
              ))}
            </div>
          </div>

          <CodeBlock language="Sample envelope (POST body)">{info.soap.sampleEnvelope}</CodeBlock>

          <p className="text-[11px] text-muted-foreground">
            Each operation accepts/returns the model record fields. Authentication uses the same bearer token as the REST API.
          </p>
        </ScrollPane>
      </TabsContent>

      {/* gRPC */}
      <TabsContent value="grpc" className="mt-1">
        <ScrollPane className="space-y-3" style={{ height: scrollH }}>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">gRPC (federation transport)</h4>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-muted-foreground">Service:</span> <span className="font-mono">{info.grpc.service}</span></div>
            <div><span className="text-muted-foreground">RPC:</span> <span className="font-mono">{info.grpc.rpc}</span></div>
            <div><span className="text-muted-foreground">Port (env):</span> <span className="font-mono">{info.grpc.defaultPort}</span></div>
            <div className="truncate"><span className="text-muted-foreground">Proto:</span> <span className="font-mono text-[10px]">{info.grpc.protoPath}</span></div>
          </div>

          <div>
            <h5 className="text-[10px] uppercase text-muted-foreground font-mono mb-1">Invoke ops for this model</h5>
            <div className="space-y-1">
              {info.grpc.operations.map((op) => (
                <div key={op.op} className="flex items-baseline gap-2 text-xs font-mono">
                  <span className="font-medium w-16 shrink-0">{op.op}</span>
                  <span className="text-muted-foreground text-[11px] truncate">{op.payload}</span>
                </div>
              ))}
            </div>
          </div>

          <CodeBlock language="grpcurl">{info.grpc.sampleCall}</CodeBlock>

          <p className="text-[11px] text-muted-foreground">
            One generic <span className="font-mono">Invoke</span> RPC with a JSON payload — keeps cross-service routing typed at the transport layer without per-model codegen. Auth + tenant flow via context map.
          </p>
        </ScrollPane>
      </TabsContent>

      {/* Webhook */}
      <TabsContent value="webhook" className="mt-1">
        <ScrollPane className="space-y-3" style={{ height: scrollH }}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase">Outbound Webhooks</h4>
            <a
              href={info.webhook.manageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
            >
              Manage subscriptions <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div>
            <h5 className="text-[10px] uppercase text-muted-foreground font-mono mb-1">Events this model emits</h5>
            <div className="space-y-1">
              {info.webhook.modelEvents.map((ev) => (
                <div key={ev.event} className="flex items-center gap-2 text-xs font-mono group">
                  <span className="font-medium">{ev.event}</span>
                  <CopyButton text={ev.event} />
                  <span className="text-muted-foreground text-[11px] ms-auto">{ev.description}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h5 className="text-[10px] uppercase text-muted-foreground font-mono mb-1">Signature</h5>
            <div className="text-xs space-y-1">
              <div className="font-mono">
                <span className="text-muted-foreground">Header: </span>{info.webhook.signatureHeader}
              </div>
              <div className="font-mono text-muted-foreground text-[11px]">
                {info.webhook.signatureFormat}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">{info.webhook.subscribeHint}</p>
        </ScrollPane>
      </TabsContent>

      {/* WebRTC */}
      <TabsContent value="webrtc" className="mt-1">
        <ScrollPane className="space-y-3" style={{ height: scrollH }}>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">WebRTC Signaling</h4>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-muted-foreground">Namespace:</span> <span className="font-mono">{info.webrtc.namespace}</span></div>
            <div><span className="text-muted-foreground">Transport:</span> <span className="font-mono">{info.webrtc.transport}</span></div>
            <div className="col-span-2"><span className="text-muted-foreground">ICE servers (env):</span> <span className="font-mono">{info.webrtc.iceServersEnv}</span></div>
          </div>

          <div>
            <h5 className="text-[10px] uppercase text-muted-foreground font-mono mb-1">Client → Server events</h5>
            <div className="space-y-1">
              {info.webrtc.clientEvents.map((ev) => (
                <div key={ev.name} className="flex items-baseline gap-2 text-xs font-mono">
                  <span className="font-medium w-16 shrink-0">{ev.name}</span>
                  <span className="text-muted-foreground text-[11px] truncate">{ev.payload}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h5 className="text-[10px] uppercase text-muted-foreground font-mono mb-1">Server → Client events</h5>
            <div className="space-y-1">
              {info.webrtc.serverEvents.map((ev) => (
                <div key={ev.name} className="flex items-baseline gap-2 text-xs font-mono">
                  <span className="font-medium w-20 shrink-0">{ev.name}</span>
                  <span className="text-muted-foreground text-[11px] truncate">{ev.payload}</span>
                </div>
              ))}
            </div>
          </div>

          <CodeBlock language="Browser client">{info.webrtc.sampleClient}</CodeBlock>

          <p className="text-[11px] text-muted-foreground">
            Server only relays SDP offer/answer + ICE candidates. Media flows peer-to-peer once the connection is established.
          </p>
        </ScrollPane>
      </TabsContent>

      {/* Fields */}
      <TabsContent value="fields" className="mt-1">
        <ScrollPane style={{ height: scrollH }}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-start py-1 pe-3 font-medium">Field</th>
                  <th className="text-start py-1 pe-3 font-medium">Type</th>
                  <th className="text-start py-1 pe-3 font-medium hidden sm:table-cell">Flags</th>
                  <th className="text-start py-1 pe-3 font-medium hidden md:table-cell">Reference</th>
                  <th className="text-start py-1 font-medium hidden md:table-cell">Default</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(info.fields).map(([name, f]) => (
                  <tr key={name} className="border-b border-dashed last:border-0 hover:bg-muted/50">
                    <td className="py-1 pe-3 font-mono font-medium text-[11px]">{name}</td>
                    <td className="py-1 pe-3 font-mono text-muted-foreground text-[11px]">{f.type}</td>
                    <td className="py-1 pe-3 hidden sm:table-cell">
                      <div className="flex gap-1 flex-wrap">
                        {f.required && <Badge variant="destructive" className="text-[10px] px-1 py-0 h-4">req</Badge>}
                        {f.unique && <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">uniq</Badge>}
                        {f.primary && <Badge className="text-[10px] px-1 py-0 h-4">pk</Badge>}
                        {f.virtual && <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">virtual</Badge>}
                        {f.translate && <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">i18n</Badge>}
                        {f.compute && <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">computed</Badge>}
                      </div>
                    </td>
                    <td className="py-1 pe-3 font-mono text-muted-foreground text-[11px] hidden md:table-cell">
                      {f.reference ? `${f.reference.table}${f.reference.field ? `.${f.reference.field}` : ''}` : ''}
                    </td>
                    <td className="py-1 font-mono text-muted-foreground text-[11px] hidden md:table-cell">{f.default || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ScrollPane>
      </TabsContent>

      {/* Options */}
      <TabsContent value="options" className="mt-1">
        <ScrollPane style={{ height: scrollH }}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Object.entries(info.options).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">{key}:</span>
                {typeof value === 'boolean' ? (
                  <Badge variant={value ? 'default' : 'secondary'} className="text-[10px] px-1.5 py-0 h-4">
                    {value ? 'on' : 'off'}
                  </Badge>
                ) : (
                  <span className="font-mono">{String(value)}</span>
                )}
              </div>
            ))}
          </div>
        </ScrollPane>
      </TabsContent>

      {/* Behavior */}
      <TabsContent value="behavior" className="mt-1">
        <ScrollPane className="space-y-4" style={{ height: scrollH }}>
          {info.workflow && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-2">
                <Workflow className="h-3 w-3 inline me-1" />
                Workflow (field: {info.workflow.field})
              </h4>
              <div className="flex flex-wrap gap-1 mb-2">
                {Object.entries(info.workflow.states).map(([key, state]: [string, any]) => (
                  <Badge key={key} variant="outline" className="text-[10px]">
                    {state.label || key}
                  </Badge>
                ))}
              </div>
              <div className="space-y-1">
                {info.workflow.transitions?.map((t, i) => (
                  <div key={i} className="text-xs font-mono text-muted-foreground">
                    {t.from} → {t.to}
                    {t.label && <span className="text-foreground ms-2">({t.label})</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {Object.keys(info.actions).length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-2">
                <Zap className="h-3 w-3 inline me-1" />
                Server Actions
              </h4>
              <div className="space-y-1">
                {Object.entries(info.actions).map(([name, action]) => (
                  <div key={name} className="flex items-center gap-2 text-xs flex-wrap">
                    <span className="font-mono font-medium">{name}</span>
                    <span className="text-muted-foreground">→ {action.method}()</span>
                    {action.multi && <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">multi</Badge>}
                    {action.confirm && <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">confirm</Badge>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {Object.keys(info.onchange).length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-2">Onchange Handlers</h4>
              <div className="space-y-1">
                {Object.entries(info.onchange).map(([field, method]) => (
                  <div key={field} className="text-xs font-mono">
                    <span className="text-foreground">{field}</span>
                    <span className="text-muted-foreground"> → {method}()</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!info.workflow && Object.keys(info.actions).length === 0 && Object.keys(info.onchange).length === 0 && (
            <div className="text-xs text-muted-foreground">No workflow, actions, or onchange handlers defined.</div>
          )}
        </ScrollPane>
      </TabsContent>

      {/* Components Inspector */}
      <TabsContent value="components" className="mt-1">
        <div style={{ height: scrollH, overflow: 'auto' }}>
          <ComponentInspector />
        </div>
      </TabsContent>
    </Tabs>
  )
}
