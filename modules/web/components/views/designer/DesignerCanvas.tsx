import React, { useCallback, useRef } from 'react'
import { cn } from '@/lib/utils'
import { useDesignerStore, type ZoneName, type VisualElement } from './hooks/useDesignerStore'
import { ElementRenderer, ElementWrapper } from './elements'

/** Paper sizes in mm */
const PAPER_SIZES: Record<string, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  a5: { width: 148, height: 210 },
  letter: { width: 215.9, height: 279.4 },
  legal: { width: 215.9, height: 355.6 },
  b5: { width: 176, height: 250 },
}

export function DesignerCanvas() {
  const {
    template, zoom, showGrid, activeZone, previewMode,
    setActiveZone, clearSelection, addElement,
  } = useDesignerStore()

  const containerRef = useRef<HTMLDivElement>(null)

  // Resolve paper dimensions
  const paperKey = template.paperSize?.toLowerCase() || 'a4'
  let paper: { width: number; height: number } = PAPER_SIZES[paperKey] ?? PAPER_SIZES.a4!
  if (template.orientation === 'landscape') {
    paper = { width: paper.height, height: paper.width }
  }

  const margins = template.margins || { top: 15, right: 15, bottom: 15, left: 15 }
  const contentWidth = paper.width - margins.left - margins.right

  // Scale: mm to pixels. Base scale = 3px/mm, then apply zoom
  const baseScale = 3
  const scale = baseScale * zoom
  const gridSize = template.gridSize || 2

  const paperWidthPx = paper.width * scale
  const paperHeightPx = paper.height * scale
  const marginLeftPx = margins.left * scale
  const marginTopPx = margins.top * scale
  const contentWidthPx = contentWidth * scale

  const zones: { name: ZoneName; label: string; height: number; elements: VisualElement[] }[] = [
    { name: 'header', label: 'Header', height: template.header.height, elements: template.header.elements },
    { name: 'body', label: 'Body', height: template.body.height, elements: template.body.elements },
    { name: 'footer', label: 'Footer', height: template.footer.height, elements: template.footer.elements },
  ]

  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      clearSelection()
    }
  }, [clearSelection])

  const handleZoneClick = useCallback((zone: ZoneName) => (e: React.MouseEvent) => {
    setActiveZone(zone)
    if (e.target === e.currentTarget) {
      clearSelection()
    }
  }, [setActiveZone, clearSelection])

  // Handle drop from palette
  const handleDrop = useCallback((zone: ZoneName) => (e: React.DragEvent) => {
    e.preventDefault()
    const data = e.dataTransfer.getData('application/json')
    if (!data) return

    try {
      const elementType = JSON.parse(data)
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const x = Math.max(0, (e.clientX - rect.left) / scale)
      const y = Math.max(0, (e.clientY - rect.top) / scale)

      // Snap to grid
      const snappedX = Math.round(x / gridSize) * gridSize
      const snappedY = Math.round(y / gridSize) * gridSize

      const newElement: VisualElement = {
        id: crypto.randomUUID(),
        type: elementType.type,
        x: snappedX,
        y: snappedY,
        width: elementType.defaultWidth || 40,
        height: elementType.defaultHeight || 10,
        ...elementType.defaults,
      }

      addElement(zone, newElement)
    } catch {
      // Invalid drop data
    }
  }, [scale, gridSize, addElement])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }, [])

  // Grid pattern
  const gridPatternId = `grid-${gridSize}`
  const gridSizePx = gridSize * scale

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto bg-muted/50 flex justify-center p-8"
      onClick={handleCanvasClick}
    >
      <div className="relative" style={{ width: paperWidthPx, minHeight: paperHeightPx }}>
        {/* Paper */}
        <div
          className="bg-white shadow-lg border border-border relative"
          style={{ width: paperWidthPx, minHeight: paperHeightPx }}
        >
          {/* Grid overlay */}
          {showGrid && !previewMode && (
            <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%">
              <defs>
                <pattern id={gridPatternId} width={gridSizePx} height={gridSizePx} patternUnits="userSpaceOnUse">
                  <circle cx={gridSizePx / 2} cy={gridSizePx / 2} r={0.5} fill="#d1d5db" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${gridPatternId})`} />
            </svg>
          )}

          {/* Margin guides */}
          {!previewMode && (
            <div
              className="absolute border border-dashed border-blue-200/40 pointer-events-none z-0"
              style={{
                left: marginLeftPx,
                top: marginTopPx,
                width: contentWidthPx,
                height: paperHeightPx - (margins.top + margins.bottom) * scale,
              }}
            />
          )}

          {/* Zones */}
          {(() => {
            let yOffset = marginTopPx
            return zones.map(({ name, label, height, elements }) => {
              const zoneHeightPx = height * scale
              const top = yOffset
              yOffset += zoneHeightPx

              return (
                <div
                  key={name}
                  className={cn(
                    'absolute',
                    !previewMode && activeZone === name && 'ring-1 ring-inset ring-blue-400/30',
                  )}
                  style={{
                    left: marginLeftPx,
                    top,
                    width: contentWidthPx,
                    height: zoneHeightPx,
                  }}
                  onClick={handleZoneClick(name)}
                  onDrop={handleDrop(name)}
                  onDragOver={handleDragOver}
                >
                  {/* Zone label */}
                  {!previewMode && (
                    <div
                      className={cn(
                        'absolute -left-1 -top-4 text-[10px] uppercase tracking-wide px-1 rounded-t',
                        activeZone === name ? 'text-blue-600 font-medium' : 'text-muted-foreground/50',
                      )}
                    >
                      {label}
                    </div>
                  )}

                  {/* Zone separator */}
                  {!previewMode && name !== 'header' && (
                    <div className="absolute top-0 left-0 right-0 border-t border-dashed border-muted-foreground/20" />
                  )}

                  {/* Elements */}
                  {elements.map((element) => (
                    <ElementWrapper key={element.id} element={element} scale={scale}>
                      <ElementRenderer element={element} scale={scale} />
                    </ElementWrapper>
                  ))}
                </div>
              )
            })
          })()}
        </div>

        {/* Paper size label */}
        {!previewMode && (
          <div className="text-center text-xs text-muted-foreground mt-2">
            {template.paperSize.toUpperCase()} {template.orientation} — {paper.width}×{paper.height}mm — {Math.round(zoom * 100)}%
          </div>
        )}
      </div>
    </div>
  )
}
