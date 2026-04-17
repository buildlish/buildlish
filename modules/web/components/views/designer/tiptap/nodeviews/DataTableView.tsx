import { useState } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { PlusIcon, Trash2Icon, GripVerticalIcon, Settings2Icon } from 'lucide-react'
import type { DataTableColumn } from '../extensions/DataTableExtension'

export default function DataTableView({ node, updateAttributes }: NodeViewProps) {
  const { source, columns, showHeader, headerBgColor, showGridLines } = node.attrs
  const [editOpen, setEditOpen] = useState(false)
  const [editColumns, setEditColumns] = useState<DataTableColumn[]>(columns || [])
  const [editSource, setEditSource] = useState(source || 'lines')

  function handleSave() {
    updateAttributes({ source: editSource, columns: editColumns })
    setEditOpen(false)
  }

  function addColumn() {
    setEditColumns(prev => [...prev, { field: '', label: '', width: '', align: 'left', format: 'string' }])
  }

  function removeColumn(index: number) {
    setEditColumns(prev => prev.filter((_, i) => i !== index))
  }

  function updateColumn(index: number, key: keyof DataTableColumn, value: string) {
    setEditColumns(prev => prev.map((col, i) => i === index ? { ...col, [key]: value } : col))
  }

  function moveColumn(from: number, to: number) {
    if (to < 0 || to >= editColumns.length) return
    const updated = [...editColumns]
    const [item] = updated.splice(from, 1)
    updated.splice(to, 0, item!)
    setEditColumns(updated)
  }

  const cols: DataTableColumn[] = columns || []

  return (
    <NodeViewWrapper data-data-table="" contentEditable={false}>
      <div className="my-3 border-2 border-dashed border-border rounded-lg overflow-hidden">
        {/* Header bar */}
        <div className="flex items-center justify-between px-3 py-1.5 bg-muted/50 border-b">
          <span className="text-xs font-medium text-muted-foreground">
            Data Table — <code className="text-primary">{source}</code>
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs gap-1"
            onClick={() => {
              setEditColumns(columns || [])
              setEditSource(source || 'lines')
              setEditOpen(true)
            }}
          >
            <Settings2Icon className="h-3 w-3" />
            Edit
          </Button>
        </div>

        {/* Table preview */}
        {cols.length > 0 ? (
          <table className="w-full text-xs">
            {showHeader !== false && (
              <thead>
                <tr>
                  {cols.map((col, i) => (
                    <th
                      key={i}
                      className="px-2 py-1.5 text-left font-semibold border-b"
                      style={{
                        backgroundColor: headerBgColor || '#f3f4f6',
                        width: col.width || undefined,
                        textAlign: col.align || 'left',
                      }}
                    >
                      {col.label || col.field}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {[1, 2, 3].map(row => (
                <tr key={row} className={row % 2 === 0 ? 'bg-muted/30' : ''}>
                  {cols.map((col, i) => (
                    <td
                      key={i}
                      className="px-2 py-1 font-mono text-muted-foreground"
                      style={{
                        textAlign: col.align || 'left',
                        borderBottom: showGridLines !== false ? '1px solid hsl(var(--border))' : undefined,
                      }}
                    >
                      {`{${source}.${col.field}}`}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="p-4 text-center text-xs text-muted-foreground">
            No columns configured. Click Edit to add columns.
          </div>
        )}
      </div>

      {/* Column editor dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure Data Table</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="text-xs">Data Source (relation name)</Label>
              <Input
                value={editSource}
                onChange={e => setEditSource(e.target.value)}
                placeholder="e.g., lines, payments"
                className="h-8 text-sm mt-1"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-xs">Columns</Label>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={addColumn}>
                  <PlusIcon className="h-3 w-3" /> Add Column
                </Button>
              </div>

              <div className="space-y-2">
                {editColumns.map((col, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 border rounded-md bg-background">
                    <div className="flex flex-col gap-0.5">
                      <button
                        className="text-muted-foreground hover:text-foreground p-0.5"
                        onClick={() => moveColumn(i, i - 1)}
                        disabled={i === 0}
                      >
                        <GripVerticalIcon className="h-3 w-3" />
                      </button>
                    </div>

                    <Input
                      value={col.field}
                      onChange={e => updateColumn(i, 'field', e.target.value)}
                      placeholder="Field name"
                      className="h-7 text-xs flex-1"
                    />
                    <Input
                      value={col.label}
                      onChange={e => updateColumn(i, 'label', e.target.value)}
                      placeholder="Label"
                      className="h-7 text-xs flex-1"
                    />
                    <Input
                      value={col.width || ''}
                      onChange={e => updateColumn(i, 'width', e.target.value)}
                      placeholder="Width"
                      className="h-7 text-xs w-16"
                    />
                    <Select
                      value={col.align || 'left'}
                      onValueChange={v => updateColumn(i, 'align', v)}
                    >
                      <SelectTrigger className="h-7 text-xs w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="left">Left</SelectItem>
                        <SelectItem value="center">Center</SelectItem>
                        <SelectItem value="right">Right</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select
                      value={col.format || 'string'}
                      onValueChange={v => updateColumn(i, 'format', v)}
                    >
                      <SelectTrigger className="h-7 text-xs w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="string">Text</SelectItem>
                        <SelectItem value="number">Number</SelectItem>
                        <SelectItem value="currency">Currency</SelectItem>
                        <SelectItem value="percent">Percent</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      onClick={() => removeColumn(i)}
                    >
                      <Trash2Icon className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Columns</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </NodeViewWrapper>
  )
}
