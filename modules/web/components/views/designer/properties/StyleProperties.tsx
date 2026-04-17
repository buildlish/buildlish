import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { VisualElement, ElementStyle } from '../hooks/useDesignerStore'

interface StylePropertiesProps {
  element: VisualElement
  onChange: (updates: Partial<VisualElement>) => void
}

export function StyleProperties({ element, onChange }: StylePropertiesProps) {
  const style: ElementStyle = element.style || {}

  const updateStyle = (key: keyof ElementStyle, value: any) => {
    onChange({ style: { ...style, [key]: value } })
  }

  return (
    <div className="space-y-3">
      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Style</h4>

      {/* Font family */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Font</Label>
          <Select value={style.fontFamily || 'Helvetica'} onValueChange={(v) => updateStyle('fontFamily', v)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Helvetica">Helvetica</SelectItem>
              <SelectItem value="Times">Times</SelectItem>
              <SelectItem value="Courier">Courier</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Size</Label>
          <Input
            type="number"
            className="h-7 text-xs"
            value={style.fontSize || 10}
            onChange={(e) => updateStyle('fontSize', Number(e.target.value))}
            min={4}
            max={72}
          />
        </div>
      </div>

      {/* Font weight / style */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Weight</Label>
          <Select value={style.fontWeight || 'normal'} onValueChange={(v) => updateStyle('fontWeight', v)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="bold">Bold</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Style</Label>
          <Select value={style.fontStyle || 'normal'} onValueChange={(v) => updateStyle('fontStyle', v)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="italic">Italic</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Colors */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Color</Label>
          <div className="flex gap-1">
            <input
              type="color"
              className="w-7 h-7 rounded border cursor-pointer"
              value={style.color || '#000000'}
              onChange={(e) => updateStyle('color', e.target.value)}
            />
            <Input
              className="h-7 text-xs flex-1"
              value={style.color || '#000000'}
              onChange={(e) => updateStyle('color', e.target.value)}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Background</Label>
          <div className="flex gap-1">
            <input
              type="color"
              className="w-7 h-7 rounded border cursor-pointer"
              value={style.backgroundColor || '#ffffff'}
              onChange={(e) => updateStyle('backgroundColor', e.target.value)}
            />
            <Input
              className="h-7 text-xs flex-1"
              value={style.backgroundColor || ''}
              placeholder="none"
              onChange={(e) => updateStyle('backgroundColor', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Alignment */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Text Align</Label>
          <Select value={style.textAlign || 'left'} onValueChange={(v) => updateStyle('textAlign', v)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Left</SelectItem>
              <SelectItem value="center">Center</SelectItem>
              <SelectItem value="right">Right</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">V. Align</Label>
          <Select value={style.verticalAlign || 'top'} onValueChange={(v) => updateStyle('verticalAlign', v)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="top">Top</SelectItem>
              <SelectItem value="middle">Middle</SelectItem>
              <SelectItem value="bottom">Bottom</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Border */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <Label className="text-xs">Border W.</Label>
          <Input
            type="number"
            className="h-7 text-xs"
            value={style.borderWidth || 0}
            onChange={(e) => updateStyle('borderWidth', Number(e.target.value))}
            min={0}
            max={10}
          />
        </div>
        <div>
          <Label className="text-xs">Border</Label>
          <Select value={style.borderStyle || 'solid'} onValueChange={(v) => updateStyle('borderStyle', v)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="solid">Solid</SelectItem>
              <SelectItem value="dashed">Dashed</SelectItem>
              <SelectItem value="dotted">Dotted</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Radius</Label>
          <Input
            type="number"
            className="h-7 text-xs"
            value={style.borderRadius || 0}
            onChange={(e) => updateStyle('borderRadius', Number(e.target.value))}
            min={0}
          />
        </div>
      </div>

      {/* Opacity */}
      <div>
        <Label className="text-xs">Opacity</Label>
        <Input
          type="number"
          className="h-7 text-xs"
          value={style.opacity ?? 1}
          onChange={(e) => updateStyle('opacity', Number(e.target.value))}
          min={0}
          max={1}
          step={0.1}
        />
      </div>
    </div>
  )
}
