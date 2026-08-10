import React from 'react'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  MousePointer2,
  Pencil,
  Square,
  Circle as CircleIcon,
  Type as TypeIcon,
  StickyNote,
  Eraser,
  Undo,
  Redo,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * WhiteboardView — minimal freeform canvas. Built with a vanilla HTML5
 * canvas (no excalidraw / tldraw dependency) so it stays light. Covers
 * the 80% case: pen, shapes, sticky notes, text. Multi-user / persisted
 * boards remain on the roadmap once we wire CRDTs.
 *
 * Tools:
 *   - Select   (drag to move shapes)
 *   - Pen      (freehand stroke)
 *   - Rect     (drag a rectangle)
 *   - Circle   (drag a circle)
 *   - Text     (click + type)
 *   - Sticky   (yellow note with text)
 *   - Eraser   (click a shape to delete)
 *
 * Storage: in-memory only by default. Pass `definition.shapes` to seed
 * an initial canvas and `onChange` to receive every diff for persistence.
 */

type Tool = 'select' | 'pen' | 'rect' | 'circle' | 'text' | 'sticky' | 'eraser'

interface Shape {
  id: string
  type: 'pen' | 'rect' | 'circle' | 'text' | 'sticky'
  color: string
  // Pen — list of points. Others — top-left + width/height (or radius).
  points?: Array<{ x: number; y: number }>
  x?: number
  y?: number
  w?: number
  h?: number
  text?: string
}

interface Props {
  definition?: { shapes?: Shape[] }
  onChange?: (shapes: Shape[]) => void
  token?: string
}

const PALETTE = ['#0f172a', '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#ec4899'] as const
const DEFAULT_COLOR = PALETTE[0]

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const WhiteboardView: React.FC<Props> = ({ definition, onChange }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [tool, setTool] = React.useState<Tool>('select')
  const [color, setColor] = React.useState<string>(DEFAULT_COLOR)
  const [shapes, setShapes] = React.useState<Shape[]>(definition?.shapes || [])
  const [history, setHistory] = React.useState<Shape[][]>([])
  const [redoStack, setRedoStack] = React.useState<Shape[][]>([])
  const [drafting, setDrafting] = React.useState<Shape | null>(null)
  const [dragging, setDragging] = React.useState<{ id: string; ox: number; oy: number } | null>(null)

  // Push to history before any mutation.
  const commit = React.useCallback(
    (next: Shape[]) => {
      setHistory((h) => [...h, shapes])
      setRedoStack([])
      setShapes(next)
      onChange?.(next)
    },
    [shapes, onChange],
  )

  const undo = () => {
    setHistory((h) => {
      if (!h.length) return h
      const prev = h[h.length - 1]!
      setRedoStack((r) => [...r, shapes])
      setShapes(prev)
      onChange?.(prev)
      return h.slice(0, -1)
    })
  }
  const redo = () => {
    setRedoStack((r) => {
      if (!r.length) return r
      const next = r[r.length - 1]!
      setHistory((h) => [...h, shapes])
      setShapes(next)
      onChange?.(next)
      return r.slice(0, -1)
    })
  }

  // ── Render loop ─────────────────────────────────────────────────
  const draw = React.useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    // Light grid for orientation.
    ctx.save()
    ctx.strokeStyle = 'rgba(127,127,127,0.08)'
    ctx.lineWidth = 1
    for (let x = 0; x < canvas.width; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke()
    }
    for (let y = 0; y < canvas.height; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke()
    }
    ctx.restore()

    const all = drafting ? [...shapes, drafting] : shapes
    for (const s of all) {
      renderShape(ctx, s)
    }
  }, [shapes, drafting])

  React.useEffect(() => { draw() }, [draw])

  // Match canvas resolution to displayed size for crisp lines.
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ro = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      const ctx = canvas.getContext('2d')
      ctx?.scale(dpr, dpr)
      draw()
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [draw])

  // ── Pointer handling ────────────────────────────────────────────
  const localPoint = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const hitTest = (p: { x: number; y: number }): Shape | null => {
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i]!
      if (s.type === 'rect' || s.type === 'text' || s.type === 'sticky') {
        if (p.x >= s.x! && p.x <= s.x! + s.w! && p.y >= s.y! && p.y <= s.y! + s.h!) return s
      } else if (s.type === 'circle') {
        const rx = s.w! / 2, ry = s.h! / 2
        const cx = s.x! + rx, cy = s.y! + ry
        if (((p.x - cx) ** 2) / (rx * rx) + ((p.y - cy) ** 2) / (ry * ry) <= 1) return s
      } else if (s.type === 'pen' && s.points) {
        for (const pt of s.points) {
          if (Math.hypot(pt.x - p.x, pt.y - p.y) < 6) return s
        }
      }
    }
    return null
  }

  const onPointerDown = (e: React.PointerEvent) => {
    canvasRef.current?.setPointerCapture(e.pointerId)
    const p = localPoint(e)
    if (tool === 'select') {
      const hit = hitTest(p)
      if (hit) setDragging({ id: hit.id, ox: p.x - (hit.x ?? hit.points?.[0]?.x ?? 0), oy: p.y - (hit.y ?? hit.points?.[0]?.y ?? 0) })
      return
    }
    if (tool === 'eraser') {
      const hit = hitTest(p)
      if (hit) commit(shapes.filter((s) => s.id !== hit.id))
      return
    }
    if (tool === 'pen') {
      setDrafting({ id: uid(), type: 'pen', color, points: [p] })
      return
    }
    if (tool === 'text' || tool === 'sticky') {
      const txt = window.prompt(tool === 'sticky' ? 'Sticky note' : 'Text')
      if (txt == null) return
      commit([...shapes, {
        id: uid(), type: tool, color: tool === 'sticky' ? '#fde68a' : color,
        x: p.x, y: p.y, w: tool === 'sticky' ? 160 : Math.max(60, txt.length * 8), h: tool === 'sticky' ? 120 : 28,
        text: txt,
      }])
      return
    }
    // rect / circle — start drafting
    setDrafting({ id: uid(), type: tool, color, x: p.x, y: p.y, w: 0, h: 0 })
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const p = localPoint(e)
    if (dragging) {
      setShapes((arr) => arr.map((s) => {
        if (s.id !== dragging.id) return s
        if (s.points) {
          const dx = p.x - dragging.ox - (s.points[0]?.x ?? 0)
          const dy = p.y - dragging.oy - (s.points[0]?.y ?? 0)
          return { ...s, points: s.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) }
        }
        return { ...s, x: p.x - dragging.ox, y: p.y - dragging.oy }
      }))
      return
    }
    if (!drafting) return
    if (drafting.type === 'pen') {
      setDrafting({ ...drafting, points: [...(drafting.points || []), p] })
    } else {
      setDrafting({ ...drafting, w: p.x - drafting.x!, h: p.y - drafting.y! })
    }
  }

  const onPointerUp = () => {
    if (dragging) {
      onChange?.(shapes)
      setDragging(null)
      return
    }
    if (drafting) {
      // Normalize negative w/h before commit so future hit-test math works.
      const s = { ...drafting }
      if (s.w != null && s.w < 0) { s.x! += s.w; s.w = -s.w }
      if (s.h != null && s.h < 0) { s.y! += s.h; s.h = -s.h }
      commit([...shapes, s])
      setDrafting(null)
    }
  }

  return (
    <div className="flex h-full w-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-1.5">
        <ToggleGroup type="single" value={tool} onValueChange={(v) => v && setTool(v as Tool)} size="sm">
          <ToggleGroupItem value="select" aria-label="Select"><MousePointer2 className="h-4 w-4" /></ToggleGroupItem>
          <ToggleGroupItem value="pen" aria-label="Pen"><Pencil className="h-4 w-4" /></ToggleGroupItem>
          <ToggleGroupItem value="rect" aria-label="Rectangle"><Square className="h-4 w-4" /></ToggleGroupItem>
          <ToggleGroupItem value="circle" aria-label="Circle"><CircleIcon className="h-4 w-4" /></ToggleGroupItem>
          <ToggleGroupItem value="text" aria-label="Text"><TypeIcon className="h-4 w-4" /></ToggleGroupItem>
          <ToggleGroupItem value="sticky" aria-label="Sticky note"><StickyNote className="h-4 w-4" /></ToggleGroupItem>
          <ToggleGroupItem value="eraser" aria-label="Eraser"><Eraser className="h-4 w-4" /></ToggleGroupItem>
        </ToggleGroup>
        <div className="flex items-center gap-1 ms-2">
          {PALETTE.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={cn('h-5 w-5 rounded-full border-2', color === c ? 'border-foreground' : 'border-transparent')}
              style={{ background: c }}
              aria-label={`Color ${c}`}
            />
          ))}
        </div>
        <div className="ms-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={undo} disabled={!history.length} className="h-7"><Undo className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="sm" onClick={redo} disabled={!redoStack.length} className="h-7"><Redo className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="sm" onClick={() => commit([])} disabled={!shapes.length} className="h-7"><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative bg-card">
        <canvas
          ref={canvasRef}
          className={cn('absolute inset-0 w-full h-full',
            tool === 'select' ? 'cursor-default' :
            tool === 'eraser' ? 'cursor-pointer' : 'cursor-crosshair',
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        />
      </div>
    </div>
  )
}

function renderShape(ctx: CanvasRenderingContext2D, s: Shape) {
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (s.type === 'pen' && s.points?.length) {
    ctx.beginPath()
    ctx.moveTo(s.points[0]!.x, s.points[0]!.y)
    for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i]!.x, s.points[i]!.y)
    ctx.stroke()
  } else if (s.type === 'rect') {
    ctx.strokeRect(s.x!, s.y!, s.w!, s.h!)
  } else if (s.type === 'circle') {
    const rx = (s.w ?? 0) / 2, ry = (s.h ?? 0) / 2
    ctx.beginPath()
    ctx.ellipse(s.x! + rx, s.y! + ry, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2)
    ctx.stroke()
  } else if (s.type === 'text') {
    ctx.font = '14px system-ui, sans-serif'
    ctx.textBaseline = 'top'
    ctx.fillText(s.text || '', s.x!, s.y!)
  } else if (s.type === 'sticky') {
    ctx.fillStyle = s.color
    ctx.fillRect(s.x!, s.y!, s.w!, s.h!)
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'
    ctx.strokeRect(s.x!, s.y!, s.w!, s.h!)
    ctx.fillStyle = '#0f172a'
    ctx.font = '13px system-ui, sans-serif'
    ctx.textBaseline = 'top'
    wrapText(ctx, s.text || '', s.x! + 8, s.y! + 8, s.w! - 16, 16)
  }
  ctx.restore()
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  const words = text.split(/\s+/)
  let line = ''
  let yy = y
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy)
      line = w
      yy += lineH
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, x, yy)
}

export default WhiteboardView
