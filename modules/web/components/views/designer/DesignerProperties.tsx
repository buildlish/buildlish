import { useCallback } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { useDesignerStore, type VisualElement } from './hooks/useDesignerStore'
import { StyleProperties } from './properties/StyleProperties'
import { DataBindingProperties } from './properties/DataBindingProperties'
import { ConditionProperties } from './properties/ConditionProperties'
import { TableColumnEditor } from './properties/TableColumnEditor'

interface DesignerPropertiesProps {
  modelFields?: { name: string; type: string; label?: string }[]
}

export function DesignerProperties({ modelFields = [] }: DesignerPropertiesProps) {
  const { getSelectedElements, updateElement, template, updateZoneHeight } = useDesignerStore()
  const selected = getSelectedElements()

  const handleChange = useCallback((elementId: string, updates: Partial<VisualElement>) => {
    updateElement(elementId, updates)
  }, [updateElement])

  // Nothing selected — show zone/template properties
  if (selected.length === 0) {
    return (
      <div className="w-60 border-l bg-background flex flex-col">
        <div className="px-3 py-2 border-b">
          <h3 className="text-sm font-medium">Properties</h3>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-4">
            {/* Zone heights */}
            <div className="space-y-3">
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Zone Heights (mm)</h4>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-xs">Header</Label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={template.header.height}
                    onChange={(e) => updateZoneHeight('header', Number(e.target.value))}
                    min={10}
                  />
                </div>
                <div>
                  <Label className="text-xs">Body</Label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={template.body.height}
                    onChange={(e) => updateZoneHeight('body', Number(e.target.value))}
                    min={10}
                  />
                </div>
                <div>
                  <Label className="text-xs">Footer</Label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={template.footer.height}
                    onChange={(e) => updateZoneHeight('footer', Number(e.target.value))}
                    min={10}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Margins */}
            <div className="space-y-3">
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Margins (mm)</h4>
              <div className="grid grid-cols-2 gap-2">
                {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                  <div key={side}>
                    <Label className="text-xs capitalize">{side}</Label>
                    <Input
                      type="number"
                      className="h-7 text-xs"
                      value={template.margins[side]}
                      onChange={(e) => {
                        const newMargins = { ...template.margins, [side]: Number(e.target.value) }
                        useDesignerStore.getState().setTemplate({ ...template, margins: newMargins })
                      }}
                      min={0}
                      max={50}
                    />
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Default styles */}
            <div className="space-y-3">
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Defaults</h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Font Size</Label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={template.defaultFontSize}
                    onChange={(e) => useDesignerStore.getState().setTemplate({ ...template, defaultFontSize: Number(e.target.value) })}
                    min={6}
                    max={24}
                  />
                </div>
                <div>
                  <Label className="text-xs">Grid (mm)</Label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={template.gridSize}
                    onChange={(e) => useDesignerStore.getState().setTemplate({ ...template, gridSize: Number(e.target.value) })}
                    min={1}
                    max={20}
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Accent Color</Label>
                <div className="flex gap-1">
                  <input
                    type="color"
                    className="w-7 h-7 rounded border cursor-pointer"
                    value={template.accentColor}
                    onChange={(e) => useDesignerStore.getState().setTemplate({ ...template, accentColor: e.target.value })}
                  />
                  <Input
                    className="h-7 text-xs flex-1"
                    value={template.accentColor}
                    onChange={(e) => useDesignerStore.getState().setTemplate({ ...template, accentColor: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>
    )
  }

  // Multi-selection — show count only
  if (selected.length > 1) {
    return (
      <div className="w-60 border-l bg-background flex flex-col">
        <div className="px-3 py-2 border-b">
          <h3 className="text-sm font-medium">Properties</h3>
        </div>
        <div className="p-3 text-sm text-muted-foreground">
          {selected.length} elements selected
        </div>
      </div>
    )
  }

  // Single element selected
  const element = selected[0]!

  return (
    <div className="w-60 border-l bg-background flex flex-col">
      <div className="px-3 py-2 border-b">
        <h3 className="text-sm font-medium capitalize">{element.type.replace('_', ' ')}</h3>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {/* Position & Size */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Position (mm)</h4>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">X</Label>
                <Input
                  type="number"
                  className="h-7 text-xs"
                  value={Math.round(element.x * 10) / 10}
                  onChange={(e) => handleChange(element.id, { x: Number(e.target.value) })}
                  step={0.5}
                />
              </div>
              <div>
                <Label className="text-xs">Y</Label>
                <Input
                  type="number"
                  className="h-7 text-xs"
                  value={Math.round(element.y * 10) / 10}
                  onChange={(e) => handleChange(element.id, { y: Number(e.target.value) })}
                  step={0.5}
                />
              </div>
              <div>
                <Label className="text-xs">Width</Label>
                <Input
                  type="number"
                  className="h-7 text-xs"
                  value={Math.round(element.width * 10) / 10}
                  onChange={(e) => handleChange(element.id, { width: Number(e.target.value) })}
                  min={5}
                  step={0.5}
                />
              </div>
              <div>
                <Label className="text-xs">Height</Label>
                <Input
                  type="number"
                  className="h-7 text-xs"
                  value={Math.round(element.height * 10) / 10}
                  onChange={(e) => handleChange(element.id, { height: Number(e.target.value) })}
                  min={3}
                  step={0.5}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Type-specific data binding / content */}
          <DataBindingProperties
            element={element}
            onChange={(updates) => handleChange(element.id, updates)}
            modelFields={modelFields}
          />

          {/* Data table columns */}
          {element.type === 'data_table' && (
            <>
              <Separator />
              <TableColumnEditor
                element={element}
                onChange={(updates) => handleChange(element.id, updates)}
                modelFields={modelFields}
              />
            </>
          )}

          <Separator />

          {/* Style */}
          {element.type !== 'shape' && element.type !== 'line' && element.type !== 'spacer' && (
            <StyleProperties
              element={element}
              onChange={(updates) => handleChange(element.id, updates)}
            />
          )}

          <Separator />

          {/* Conditions */}
          <ConditionProperties
            element={element}
            onChange={(updates) => handleChange(element.id, updates)}
          />
        </div>
      </ScrollArea>
    </div>
  )
}
