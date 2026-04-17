import type { VisualElement } from '../hooks/useDesignerStore'
import { TextRenderer } from './TextRenderer'
import { DataFieldRenderer } from './DataFieldRenderer'
import { ImageRenderer } from './ImageRenderer'
import { DataTableRenderer } from './DataTableRenderer'
import { ShapeRenderer } from './ShapeRenderer'
import { LineRenderer } from './LineRenderer'
import { BarcodeRenderer } from './BarcodeRenderer'
import { ChartRenderer } from './ChartRenderer'

interface ElementRendererProps {
  element: VisualElement
  scale: number
}

export function ElementRenderer({ element, scale }: ElementRendererProps) {
  switch (element.type) {
    case 'text':
      return <TextRenderer element={element} scale={scale} />
    case 'data_field':
      return <DataFieldRenderer element={element} scale={scale} />
    case 'image':
      return <ImageRenderer element={element} scale={scale} />
    case 'data_table':
      return <DataTableRenderer element={element} scale={scale} />
    case 'chart':
      return <ChartRenderer element={element} scale={scale} />
    case 'barcode':
    case 'qrcode':
      return <BarcodeRenderer element={element} scale={scale} />
    case 'shape':
      return <ShapeRenderer element={element} scale={scale} />
    case 'line':
      return <LineRenderer element={element} scale={scale} />
    case 'spacer':
      return (
        <div className="w-full h-full border border-dashed border-muted-foreground/20 flex items-center justify-center select-none pointer-events-none">
          <span className="text-muted-foreground/30" style={{ fontSize: 8 * scale }}>Spacer</span>
        </div>
      )
    default:
      return (
        <div className="w-full h-full bg-red-50 border border-red-200 flex items-center justify-center select-none pointer-events-none">
          <span className="text-red-400" style={{ fontSize: 9 * scale }}>Unknown: {element.type}</span>
        </div>
      )
  }
}

export { ElementWrapper } from './ElementWrapper'
