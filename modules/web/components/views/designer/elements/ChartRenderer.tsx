import { BarChart3Icon } from 'lucide-react'
import type { VisualElement } from '../hooks/useDesignerStore'

interface ChartRendererProps {
  element: VisualElement
  scale: number
}

export function ChartRenderer({ element, scale }: ChartRendererProps) {
  const chartType = element.chartType || 'bar'

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-muted/20 border border-dashed border-muted-foreground/30 rounded select-none pointer-events-none">
      <BarChart3Icon className="text-muted-foreground/60" style={{ width: 28 * scale, height: 28 * scale }} />
      <span className="text-muted-foreground/50 mt-1" style={{ fontSize: 9 * scale }}>
        {chartType.charAt(0).toUpperCase() + chartType.slice(1)} Chart
      </span>
      {element.source && (
        <span className="text-blue-500/60" style={{ fontSize: 7 * scale }}>
          {element.source}
        </span>
      )}
    </div>
  )
}
