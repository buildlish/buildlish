import React, { useCallback, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useDesignerStore, type VisualElement } from '../hooks/useDesignerStore'

interface ElementWrapperProps {
  element: VisualElement
  scale: number
  children: React.ReactNode
}

type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

const HANDLE_SIZE = 8
const HANDLES: { key: ResizeHandle; cursor: string; style: React.CSSProperties }[] = [
  { key: 'nw', cursor: 'nwse-resize', style: { top: -HANDLE_SIZE / 2, left: -HANDLE_SIZE / 2 } },
  { key: 'n', cursor: 'ns-resize', style: { top: -HANDLE_SIZE / 2, left: '50%', marginLeft: -HANDLE_SIZE / 2 } },
  { key: 'ne', cursor: 'nesw-resize', style: { top: -HANDLE_SIZE / 2, right: -HANDLE_SIZE / 2 } },
  { key: 'e', cursor: 'ew-resize', style: { top: '50%', right: -HANDLE_SIZE / 2, marginTop: -HANDLE_SIZE / 2 } },
  { key: 'se', cursor: 'nwse-resize', style: { bottom: -HANDLE_SIZE / 2, right: -HANDLE_SIZE / 2 } },
  { key: 's', cursor: 'ns-resize', style: { bottom: -HANDLE_SIZE / 2, left: '50%', marginLeft: -HANDLE_SIZE / 2 } },
  { key: 'sw', cursor: 'nesw-resize', style: { bottom: -HANDLE_SIZE / 2, left: -HANDLE_SIZE / 2 } },
  { key: 'w', cursor: 'ew-resize', style: { top: '50%', left: -HANDLE_SIZE / 2, marginTop: -HANDLE_SIZE / 2 } },
]

export function ElementWrapper({ element, scale, children }: ElementWrapperProps) {
  const { selectedIds, selectElement, moveElement, resizeElement, previewMode } = useDesignerStore()
  const isSelected = selectedIds.includes(element.id)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Use refs for drag state to avoid recreating callbacks on every frame
  const dragOffsetRef = useRef<{ x: number; y: number } | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  // Local resize offset
  const [resizeOffset, setResizeOffset] = useState<{ w: number; h: number; x: number; y: number } | null>(null)

  const dragStart = useRef({ x: 0, y: 0, elX: 0, elY: 0 })
  const resizeStart = useRef({ x: 0, y: 0, elW: 0, elH: 0, elX: 0, elY: 0, handle: '' as ResizeHandle })
  const rafRef = useRef<number>(0)

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (previewMode || element.locked) return
    e.stopPropagation()
    selectElement(element.id, e.ctrlKey || e.metaKey)

    // Start drag — track locally, don't touch the store yet
    dragStart.current = { x: e.clientX, y: e.clientY, elX: element.x, elY: element.y }
    dragOffsetRef.current = { x: 0, y: 0 }
    setIsDragging(true)
    // Capture on the wrapper, not e.target (child), so capture persists during re-renders
    wrapperRef.current?.setPointerCapture(e.pointerId)
  }, [element.id, element.x, element.y, element.locked, previewMode, selectElement])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragOffsetRef.current || resizeOffset !== null) return
    const dx = (e.clientX - dragStart.current.x) / scale
    const dy = (e.clientY - dragStart.current.y) / scale
    dragOffsetRef.current = { x: dx, y: dy }
    // Use rAF to batch DOM updates and avoid layout thrashing
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      if (!wrapperRef.current || !dragOffsetRef.current) return
      const s = scale
      wrapperRef.current.style.left = `${(dragStart.current.elX + dragOffsetRef.current.x) * s}px`
      wrapperRef.current.style.top = `${(dragStart.current.elY + dragOffsetRef.current.y) * s}px`
    })
  }, [resizeOffset, scale])

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragOffsetRef.current) return
    cancelAnimationFrame(rafRef.current)
    // Commit final position to the store (snapped to grid)
    const gridSize = useDesignerStore.getState().template.gridSize || 2
    const finalX = dragStart.current.elX + dragOffsetRef.current.x
    const finalY = dragStart.current.elY + dragOffsetRef.current.y
    const snappedX = Math.round(finalX / gridSize) * gridSize
    const snappedY = Math.round(finalY / gridSize) * gridSize
    moveElement(element.id, Math.max(0, snappedX), Math.max(0, snappedY))
    dragOffsetRef.current = null
    setIsDragging(false)
    wrapperRef.current?.releasePointerCapture(e.pointerId)
  }, [element.id, moveElement])

  const handleResizeStart = useCallback((e: React.PointerEvent, handle: ResizeHandle) => {
    if (previewMode || element.locked) return
    e.stopPropagation()
    e.preventDefault()
    resizeStart.current = {
      x: e.clientX, y: e.clientY,
      elW: element.width, elH: element.height,
      elX: element.x, elY: element.y,
      handle,
    }
    setResizeOffset({ w: 0, h: 0, x: 0, y: 0 })

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - resizeStart.current.x) / scale
      const dy = (ev.clientY - resizeStart.current.y) / scale
      const { handle: h, elW, elH, elX, elY } = resizeStart.current

      let newW = elW, newH = elH, newX = elX, newY = elY

      if (h.includes('e')) newW = elW + dx
      if (h.includes('w')) { newW = elW - dx; newX = elX + dx }
      if (h.includes('s')) newH = elH + dy
      if (h.includes('n')) { newH = elH - dy; newY = elY + dy }

      // Local offset only — no store update during drag
      setResizeOffset({
        w: Math.max(5, newW) - elW,
        h: Math.max(3, newH) - elH,
        x: newX - elX,
        y: newY - elY,
      })
    }

    const onUp = () => {
      // Commit to store
      const { handle: h, elW, elH, elX, elY } = resizeStart.current
      setResizeOffset(prev => {
        if (prev) {
          const finalW = Math.max(5, elW + prev.w)
          const finalH = Math.max(3, elH + prev.h)
          resizeElement(element.id, finalW, finalH)
          if (h.includes('w') || h.includes('n')) {
            moveElement(element.id, Math.max(0, elX + prev.x), Math.max(0, elY + prev.y))
          }
        }
        return null
      })
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
  }, [element, scale, previewMode, resizeElement, moveElement])

  // Compute visual position: element position + any active resize offset
  // Drag offset is applied directly to DOM via rAF (not React state), so no dragOffset here
  const visualX = element.x + (resizeOffset?.x || 0)
  const visualY = element.y + (resizeOffset?.y || 0)
  const visualW = element.width + (resizeOffset?.w || 0)
  const visualH = element.height + (resizeOffset?.h || 0)

  if (previewMode) {
    return (
      <div
        style={{
          position: 'absolute',
          left: element.x * scale,
          top: element.y * scale,
          width: element.width * scale,
          height: element.height * scale,
        }}
      >
        {children}
      </div>
    )
  }

  return (
    <div
      ref={wrapperRef}
      className={cn(
        'absolute group',
        isSelected && 'ring-2 ring-blue-500 z-10',
        isDragging && 'cursor-grabbing',
        element.locked && 'opacity-60',
        !element.locked && !isDragging && 'cursor-grab',
      )}
      style={{
        left: visualX * scale,
        top: visualY * scale,
        width: visualW * scale,
        height: visualH * scale,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {children}

      {/* Resize handles */}
      {isSelected && !element.locked && !isDragging && HANDLES.map(({ key, cursor, style }) => (
        <div
          key={key}
          className="absolute bg-white border-2 border-blue-500 z-20"
          style={{
            ...style,
            width: HANDLE_SIZE,
            height: HANDLE_SIZE,
            cursor,
          }}
          onPointerDown={(e) => handleResizeStart(e, key)}
        />
      ))}

      {/* Lock indicator */}
      {element.locked && (
        <div className="absolute -top-5 left-0 text-xs text-muted-foreground">🔒</div>
      )}
    </div>
  )
}
