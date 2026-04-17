import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { VisualElement } from '../hooks/useDesignerStore'

interface DataBindingPropertiesProps {
  element: VisualElement
  onChange: (updates: Partial<VisualElement>) => void
  modelFields?: { name: string; type: string; label?: string }[]
}

export function DataBindingProperties({ element, onChange, modelFields = [] }: DataBindingPropertiesProps) {
  if (element.type === 'text') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Content</h4>
        <div>
          <Label className="text-xs">Text</Label>
          <textarea
            className="w-full text-xs border rounded p-2 min-h-[60px] resize-y bg-background"
            value={element.content || ''}
            onChange={(e) => onChange({ content: e.target.value })}
            placeholder="Enter text... Use {{record.field}} for data binding"
          />
          <p className="text-[10px] text-muted-foreground mt-1">
            Use {'{{record.fieldName}}'} to insert dynamic values
          </p>
        </div>
      </div>
    )
  }

  if (element.type === 'data_field') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Data Binding</h4>
        <div>
          <Label className="text-xs">Field Binding</Label>
          {modelFields.length > 0 ? (
            <Select value={element.binding || ''} onValueChange={(v) => onChange({ binding: v })}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Select field" />
              </SelectTrigger>
              <SelectContent>
                {modelFields.map((f) => (
                  <SelectItem key={f.name} value={`record.${f.name}`}>
                    {f.label || f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              className="h-7 text-xs"
              value={element.binding || ''}
              onChange={(e) => onChange({ binding: e.target.value })}
              placeholder="record.fieldName"
            />
          )}
        </div>
        <div>
          <Label className="text-xs">Format</Label>
          <Select value={element.format || 'string'} onValueChange={(v) => onChange({ format: v })}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="string">String</SelectItem>
              <SelectItem value="number">Number</SelectItem>
              <SelectItem value="currency">Currency</SelectItem>
              <SelectItem value="percent">Percent</SelectItem>
              <SelectItem value="date">Date</SelectItem>
              <SelectItem value="datetime">Date/Time</SelectItem>
              <SelectItem value="boolean">Boolean</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Prefix</Label>
            <Input
              className="h-7 text-xs"
              value={element.prefix || ''}
              onChange={(e) => onChange({ prefix: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Suffix</Label>
            <Input
              className="h-7 text-xs"
              value={element.suffix || ''}
              onChange={(e) => onChange({ suffix: e.target.value })}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Empty Text</Label>
          <Input
            className="h-7 text-xs"
            value={element.emptyText || ''}
            onChange={(e) => onChange({ emptyText: e.target.value })}
            placeholder="N/A"
          />
        </div>
      </div>
    )
  }

  if (element.type === 'image') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Image</h4>
        <div>
          <Label className="text-xs">Source</Label>
          <Select value={element.source || 'static'} onValueChange={(v) => onChange({ source: v })}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="static">Static URL</SelectItem>
              <SelectItem value="data">Data Binding</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {element.source === 'static' ? (
          <div>
            <Label className="text-xs">Image URL</Label>
            <Input
              className="h-7 text-xs"
              value={element.staticUrl || ''}
              onChange={(e) => onChange({ staticUrl: e.target.value })}
              placeholder="https://..."
            />
          </div>
        ) : (
          <div>
            <Label className="text-xs">Binding</Label>
            <Input
              className="h-7 text-xs"
              value={element.binding || ''}
              onChange={(e) => onChange({ binding: e.target.value })}
              placeholder="record.logoUrl"
            />
          </div>
        )}
        <div>
          <Label className="text-xs">Fit</Label>
          <Select value={element.fit || 'contain'} onValueChange={(v) => onChange({ fit: v })}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="contain">Contain</SelectItem>
              <SelectItem value="cover">Cover</SelectItem>
              <SelectItem value="fill">Fill</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    )
  }

  if (element.type === 'barcode' || element.type === 'qrcode') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {element.type === 'qrcode' ? 'QR Code' : 'Barcode'}
        </h4>
        <div>
          <Label className="text-xs">Binding</Label>
          <Input
            className="h-7 text-xs"
            value={element.binding || ''}
            onChange={(e) => onChange({ binding: e.target.value })}
            placeholder="record.name"
          />
        </div>
        {element.type === 'barcode' && (
          <div>
            <Label className="text-xs">Barcode Type</Label>
            <Select value={element.barcodeType || 'code128'} onValueChange={(v) => onChange({ barcodeType: v })}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="code128">Code 128</SelectItem>
                <SelectItem value="code39">Code 39</SelectItem>
                <SelectItem value="ean13">EAN-13</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    )
  }

  if (element.type === 'shape') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Shape</h4>
        <div>
          <Label className="text-xs">Type</Label>
          <Select value={element.shapeType || 'rectangle'} onValueChange={(v) => onChange({ shapeType: v })}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rectangle">Rectangle</SelectItem>
              <SelectItem value="rounded_rectangle">Rounded Rectangle</SelectItem>
              <SelectItem value="circle">Circle</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Fill</Label>
            <div className="flex gap-1">
              <input
                type="color"
                className="w-7 h-7 rounded border cursor-pointer"
                value={element.fillColor || '#ffffff'}
                onChange={(e) => onChange({ fillColor: e.target.value })}
              />
              <Input
                className="h-7 text-xs flex-1"
                value={element.fillColor || ''}
                onChange={(e) => onChange({ fillColor: e.target.value })}
                placeholder="transparent"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Stroke</Label>
            <div className="flex gap-1">
              <input
                type="color"
                className="w-7 h-7 rounded border cursor-pointer"
                value={element.strokeColor || '#000000'}
                onChange={(e) => onChange({ strokeColor: e.target.value })}
              />
              <Input
                className="h-7 text-xs flex-1"
                value={element.strokeColor || '#000000'}
                onChange={(e) => onChange({ strokeColor: e.target.value })}
              />
            </div>
          </div>
        </div>
        <div>
          <Label className="text-xs">Stroke Width</Label>
          <Input
            type="number"
            className="h-7 text-xs"
            value={element.strokeWidth || 1}
            onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })}
            min={0}
            max={10}
            step={0.5}
          />
        </div>
      </div>
    )
  }

  if (element.type === 'line') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Line</h4>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Stroke</Label>
            <div className="flex gap-1">
              <input
                type="color"
                className="w-7 h-7 rounded border cursor-pointer"
                value={element.strokeColor || '#000000'}
                onChange={(e) => onChange({ strokeColor: e.target.value })}
              />
              <Input className="h-7 text-xs flex-1" value={element.strokeColor || '#000000'} onChange={(e) => onChange({ strokeColor: e.target.value })} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Width</Label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={element.strokeWidth || 1}
              onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })}
              min={0.5}
              max={10}
              step={0.5}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Style</Label>
          <Select value={element.strokeStyle || 'solid'} onValueChange={(v) => onChange({ strokeStyle: v })}>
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
      </div>
    )
  }

  if (element.type === 'chart') {
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Chart</h4>
        <div>
          <Label className="text-xs">Chart Type</Label>
          <Select value={element.chartType || 'bar'} onValueChange={(v) => onChange({ chartType: v })}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="bar">Bar</SelectItem>
              <SelectItem value="line">Line</SelectItem>
              <SelectItem value="pie">Pie</SelectItem>
              <SelectItem value="doughnut">Doughnut</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Data Source</Label>
          <Input
            className="h-7 text-xs"
            value={element.source || ''}
            onChange={(e) => onChange({ source: e.target.value })}
            placeholder="lines"
          />
        </div>
        <div>
          <Label className="text-xs">Label Field</Label>
          <Input
            className="h-7 text-xs"
            value={element.labelField || ''}
            onChange={(e) => onChange({ labelField: e.target.value })}
            placeholder="name"
          />
        </div>
        <div>
          <Label className="text-xs">Value Field</Label>
          <Input
            className="h-7 text-xs"
            value={element.valueField || ''}
            onChange={(e) => onChange({ valueField: e.target.value })}
            placeholder="amount"
          />
        </div>
      </div>
    )
  }

  return null
}
