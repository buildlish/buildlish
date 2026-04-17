import type { VisualElement } from '../hooks/useDesignerStore'

interface ShapeRendererProps {
  element: VisualElement
  scale: number
}

export function ShapeRenderer({ element, scale }: ShapeRendererProps) {
  const fillColor = element.fillColor || 'transparent'
  const strokeColor = element.strokeColor || '#000000'
  const strokeWidth = (element.strokeWidth || 1) * scale

  if (element.shapeType === 'circle') {
    return (
      <svg className="w-full h-full pointer-events-none select-none" viewBox={`0 0 100 100`} preserveAspectRatio="none">
        <ellipse
          cx="50" cy="50" rx="48" ry="48"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      </svg>
    )
  }

  const radius = element.shapeType === 'rounded_rectangle' ? 8 : 0

  return (
    <svg className="w-full h-full pointer-events-none select-none" viewBox="0 0 100 100" preserveAspectRatio="none">
      <rect
        x="1" y="1" width="98" height="98"
        rx={radius} ry={radius}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
      />
    </svg>
  )
}
