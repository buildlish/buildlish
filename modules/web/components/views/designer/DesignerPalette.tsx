import React, { useCallback } from 'react'
import {
  TypeIcon, DatabaseIcon, ImageIcon, TableIcon, BarChart3Icon,
  BarcodeIcon, QrCodeIcon, SquareIcon, MinusIcon, SpaceIcon,
  CircleIcon, RectangleHorizontalIcon, ChevronDownIcon,
} from 'lucide-react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

interface ElementType {
  type: string
  label: string
  icon: React.ReactNode
  defaultWidth: number
  defaultHeight: number
  defaults?: Record<string, any>
}

const ELEMENT_TYPES: ElementType[] = [
  { type: 'text', label: 'Text', icon: <TypeIcon className="w-4 h-4" />, defaultWidth: 50, defaultHeight: 8, defaults: { content: 'Text' } },
  { type: 'data_field', label: 'Data Field', icon: <DatabaseIcon className="w-4 h-4" />, defaultWidth: 40, defaultHeight: 8, defaults: { binding: 'record.name', format: 'string' } },
  { type: 'image', label: 'Image', icon: <ImageIcon className="w-4 h-4" />, defaultWidth: 30, defaultHeight: 25, defaults: { source: 'static', fit: 'contain' } },
  { type: 'data_table', label: 'Data Table', icon: <TableIcon className="w-4 h-4" />, defaultWidth: 170, defaultHeight: 60, defaults: { source: 'lines', columns: [], showHeader: true, showGridLines: true } },
  { type: 'chart', label: 'Chart', icon: <BarChart3Icon className="w-4 h-4" />, defaultWidth: 80, defaultHeight: 60, defaults: { chartType: 'bar', source: 'lines' } },
  { type: 'barcode', label: 'Barcode', icon: <BarcodeIcon className="w-4 h-4" />, defaultWidth: 40, defaultHeight: 15, defaults: { barcodeType: 'code128', binding: 'record.name' } },
  { type: 'qrcode', label: 'QR Code', icon: <QrCodeIcon className="w-4 h-4" />, defaultWidth: 25, defaultHeight: 25, defaults: { binding: 'record.name' } },
  { type: 'shape', label: 'Rectangle', icon: <SquareIcon className="w-4 h-4" />, defaultWidth: 30, defaultHeight: 20, defaults: { shapeType: 'rectangle', fillColor: 'transparent', strokeColor: '#000000', strokeWidth: 1 } },
  { type: 'shape', label: 'Circle', icon: <CircleIcon className="w-4 h-4" />, defaultWidth: 20, defaultHeight: 20, defaults: { shapeType: 'circle', fillColor: 'transparent', strokeColor: '#000000', strokeWidth: 1 } },
  { type: 'shape', label: 'Rounded Rect', icon: <RectangleHorizontalIcon className="w-4 h-4" />, defaultWidth: 30, defaultHeight: 20, defaults: { shapeType: 'rounded_rectangle', fillColor: 'transparent', strokeColor: '#000000', strokeWidth: 1 } },
  { type: 'line', label: 'Line', icon: <MinusIcon className="w-4 h-4" />, defaultWidth: 50, defaultHeight: 1, defaults: { strokeColor: '#000000', strokeWidth: 1, strokeStyle: 'solid', x2: 50, y2: 0 } },
  { type: 'spacer', label: 'Spacer', icon: <SpaceIcon className="w-4 h-4" />, defaultWidth: 170, defaultHeight: 10 },
]

interface DesignerPaletteProps {
  modelFields?: { name: string; type: string; label?: string }[]
}

export function DesignerPalette({ modelFields = [] }: DesignerPaletteProps) {
  const handleDragStart = useCallback((e: React.DragEvent, elementType: ElementType) => {
    const data = {
      type: elementType.type,
      defaultWidth: elementType.defaultWidth,
      defaultHeight: elementType.defaultHeight,
      defaults: elementType.defaults,
    }
    e.dataTransfer.setData('application/json', JSON.stringify(data))
    e.dataTransfer.effectAllowed = 'copy'
  }, [])

  const handleFieldDragStart = useCallback((e: React.DragEvent, field: { name: string; type: string }) => {
    const isNumeric = ['integer', 'float', 'decimal', 'monetary'].includes(field.type)
    const data = {
      type: 'data_field',
      defaultWidth: 40,
      defaultHeight: 8,
      defaults: {
        binding: `record.${field.name}`,
        format: isNumeric ? 'number' : 'string',
      },
    }
    e.dataTransfer.setData('application/json', JSON.stringify(data))
    e.dataTransfer.effectAllowed = 'copy'
  }, [])

  return (
    <div className="w-56 border-r bg-background flex flex-col">
      <div className="px-3 py-2 border-b">
        <h3 className="text-sm font-medium text-foreground">Elements</h3>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {/* Element types */}
          <Collapsible defaultOpen>
            <CollapsibleTrigger className="flex items-center gap-1 w-full text-xs font-medium text-muted-foreground uppercase tracking-wide py-1 px-1 hover:text-foreground">
              <ChevronDownIcon className="w-3 h-3 transition-transform group-data-[state=closed]:rotate-[-90deg]" />
              Elements
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="grid grid-cols-2 gap-1 mt-1">
                {ELEMENT_TYPES.map((et, i) => (
                  <div
                    key={`${et.type}-${i}`}
                    className={cn(
                      'flex flex-col items-center gap-1 p-2 rounded border border-transparent',
                      'cursor-grab hover:bg-accent hover:border-border',
                      'text-muted-foreground hover:text-foreground transition-colors',
                    )}
                    draggable
                    onDragStart={(e) => handleDragStart(e, et)}
                  >
                    {et.icon}
                    <span className="text-[10px] leading-tight text-center">{et.label}</span>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Model fields */}
          {modelFields.length > 0 && (
            <Collapsible defaultOpen>
              <CollapsibleTrigger className="flex items-center gap-1 w-full text-xs font-medium text-muted-foreground uppercase tracking-wide py-1 px-1 hover:text-foreground mt-3">
                <ChevronDownIcon className="w-3 h-3 transition-transform group-data-[state=closed]:rotate-[-90deg]" />
                Model Fields
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="space-y-0.5 mt-1">
                  {modelFields.map((field) => (
                    <div
                      key={field.name}
                      className={cn(
                        'flex items-center gap-2 px-2 py-1 rounded',
                        'cursor-grab hover:bg-accent text-sm transition-colors',
                      )}
                      draggable
                      onDragStart={(e) => handleFieldDragStart(e, field)}
                    >
                      <DatabaseIcon className="w-3 h-3 text-blue-500 shrink-0" />
                      <span className="truncate text-xs">{field.label || field.name}</span>
                      <span className="text-[10px] text-muted-foreground ml-auto shrink-0">{field.type}</span>
                    </div>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
