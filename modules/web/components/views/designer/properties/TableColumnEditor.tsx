import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PlusIcon, Trash2Icon, GripVerticalIcon } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import type { VisualElement, DataTableColumn } from '../hooks/useDesignerStore'

interface TableColumnEditorProps {
  element: VisualElement
  onChange: (updates: Partial<VisualElement>) => void
  modelFields?: { name: string; type: string; label?: string }[]
}

export function TableColumnEditor({ element, onChange, modelFields = [] }: TableColumnEditorProps) {
  const columns: DataTableColumn[] = element.columns || []

  const updateColumn = (index: number, updates: Partial<DataTableColumn>) => {
    const newCols = [...columns]
    newCols[index] = { ...newCols[index]!, ...updates }
    onChange({ columns: newCols })
  }

  const addColumn = () => {
    onChange({
      columns: [
        ...columns,
        { field: '', label: 'Column', width: Math.floor(100 / (columns.length + 1)), format: 'string' },
      ],
    })
  }

  const removeColumn = (index: number) => {
    onChange({ columns: columns.filter((_, i) => i !== index) })
  }

  return (
    <div className="space-y-3">
      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Data Table</h4>

      {/* Source */}
      <div>
        <Label className="text-xs">Data Source</Label>
        <Input
          className="h-7 text-xs"
          value={element.source || ''}
          onChange={(e) => onChange({ source: e.target.value })}
          placeholder="lines"
        />
      </div>

      {/* Options */}
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-1.5 text-xs">
          <Switch
            checked={element.showHeader !== false}
            onCheckedChange={(v) => onChange({ showHeader: v })}
            className="scale-75"
          />
          Header
        </label>
        <label className="flex items-center gap-1.5 text-xs">
          <Switch
            checked={element.showRowNumbers || false}
            onCheckedChange={(v) => onChange({ showRowNumbers: v })}
            className="scale-75"
          />
          Row #
        </label>
        <label className="flex items-center gap-1.5 text-xs">
          <Switch
            checked={element.showGridLines !== false}
            onCheckedChange={(v) => onChange({ showGridLines: v })}
            className="scale-75"
          />
          Grid Lines
        </label>
      </div>

      {/* Alternate row color */}
      <div>
        <Label className="text-xs">Alternate Row Color</Label>
        <div className="flex gap-1">
          <input
            type="color"
            className="w-7 h-7 rounded border cursor-pointer"
            value={element.alternateRowColor || '#f9fafb'}
            onChange={(e) => onChange({ alternateRowColor: e.target.value })}
          />
          <Input
            className="h-7 text-xs flex-1"
            value={element.alternateRowColor || ''}
            onChange={(e) => onChange({ alternateRowColor: e.target.value })}
            placeholder="none"
          />
        </div>
      </div>

      {/* Columns */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label className="text-xs">Columns</Label>
          <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={addColumn}>
            <PlusIcon className="w-3 h-3 mr-1" /> Add
          </Button>
        </div>

        <div className="space-y-2">
          {columns.map((col, i) => (
            <div key={i} className="border rounded p-2 space-y-2">
              <div className="flex items-center gap-1">
                <GripVerticalIcon className="w-3 h-3 text-muted-foreground shrink-0" />
                <span className="text-xs text-muted-foreground w-4">{i + 1}</span>
                <Input
                  className="h-6 text-xs flex-1"
                  value={col.label}
                  onChange={(e) => updateColumn(i, { label: e.target.value })}
                  placeholder="Label"
                />
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => removeColumn(i)}>
                  <Trash2Icon className="w-3 h-3 text-destructive" />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <div>
                  {modelFields.length > 0 ? (
                    <Select value={col.field || ''} onValueChange={(v) => updateColumn(i, { field: v })}>
                      <SelectTrigger className="h-6 text-xs">
                        <SelectValue placeholder="Field" />
                      </SelectTrigger>
                      <SelectContent>
                        {modelFields.map((f) => (
                          <SelectItem key={f.name} value={f.name}>{f.label || f.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      className="h-6 text-xs"
                      value={col.field}
                      onChange={(e) => updateColumn(i, { field: e.target.value })}
                      placeholder="field"
                    />
                  )}
                </div>
                <Select value={col.format || 'string'} onValueChange={(v: any) => updateColumn(i, { format: v })}>
                  <SelectTrigger className="h-6 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="string">Text</SelectItem>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="currency">Currency</SelectItem>
                    <SelectItem value="percent">Percent</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  className="h-6 text-xs"
                  value={col.width}
                  onChange={(e) => updateColumn(i, { width: Number(e.target.value) })}
                  placeholder="W%"
                  min={5}
                  max={100}
                />
              </div>
              <div className="grid grid-cols-2 gap-1">
                <Select value={col.align || 'left'} onValueChange={(v: any) => updateColumn(i, { align: v })}>
                  <SelectTrigger className="h-6 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={col.aggregate || 'none'} onValueChange={(v) => updateColumn(i, { aggregate: v === 'none' ? undefined : v as any })}>
                  <SelectTrigger className="h-6 text-xs">
                    <SelectValue placeholder="Aggregate" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Aggregate</SelectItem>
                    <SelectItem value="sum">Sum</SelectItem>
                    <SelectItem value="avg">Average</SelectItem>
                    <SelectItem value="count">Count</SelectItem>
                    <SelectItem value="min">Min</SelectItem>
                    <SelectItem value="max">Max</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
