import type { VisualElement } from '../hooks/useDesignerStore'

interface LineRendererProps {
  element: VisualElement
  scale: number
}

export function LineRenderer({ element, scale }: LineRendererProps) {
  const strokeColor = element.strokeColor || '#000000'
  const strokeWidth = (element.strokeWidth || 1) * scale
  const x2 = element.x2 ?? element.width
  const y2 = element.y2 ?? 0

  const dashArray = element.strokeStyle === 'dashed' ? `${5 * scale} ${3 * scale}`
    : element.strokeStyle === 'dotted' ? `${1 * scale} ${3 * scale}`
    : undefined

  return (
    <svg className="w-full h-full pointer-events-none select-none overflow-visible">
      <line
        x1="0"
        y1="0"
        x2={x2 * scale}
        y2={y2 * scale}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={dashArray}
      />
    </svg>
  )
}
