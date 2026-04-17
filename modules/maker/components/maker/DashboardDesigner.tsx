import React, { useState } from 'react'
import { Plus, Trash2, LayoutGrid, BarChart3, Hash, List, GripVertical, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'

interface DashboardWidget {
  id: string
  type: 'metric' | 'chart' | 'list'
  title: string
  model: string
  colspan: number
  rowspan: number
  // metric
  measure?: { field: string; fn: string }
  format?: string
  icon?: string
  // chart
  chartType?: string
  groupBy?: string
  // list
  fields?: string[]
  limit?: number
  orderBy?: string[]
  // shared
  domain?: any[]
}

const emptyWidget = (type: 'metric' | 'chart' | 'list'): DashboardWidget => ({
  id: `w_${Date.now()}`,
  type,
  title: '',
  model: '',
  colspan: type === 'metric' ? 3 : 6,
  rowspan: 1,
})

interface DashboardDesignerProps {
  token: string
}

export function DashboardDesigner({ token }: DashboardDesignerProps) {
  const registeredModels = useMakerStore((s) => s.registeredModels)
  const targetModel = useMakerStore((s) => s.targetModel)
  const setDirty = useMakerStore((s) => s.setDirty)

  const [widgets, setWidgets] = useState<DashboardWidget[]>([])
  const [editWidget, setEditWidget] = useState<DashboardWidget | null>(null)
  const [saving, setSaving] = useState(false)
  const [viewName, setViewName] = useState('Dashboard')

  const addWidget = (type: 'metric' | 'chart' | 'list') => {
    const widget = emptyWidget(type)
    setWidgets((prev) => [...prev, widget])
    setEditWidget(widget)
    setDirty(true)
  }

  const updateWidget = (id: string, updates: Partial<DashboardWidget>) => {
    setWidgets((prev) => prev.map((w) => w.id === id ? { ...w, ...updates } : w))
    if (editWidget?.id === id) setEditWidget((p) => p ? { ...p, ...updates } : p)
    setDirty(true)
  }

  const removeWidget = (id: string) => {
    setWidgets((prev) => prev.filter((w) => w.id !== id))
    if (editWidget?.id === id) setEditWidget(null)
    setDirty(true)
  }

  const handleSave = async () => {
    if (!targetModel) {
      toast.error('Select a model from the sidebar first')
      return
    }
    setSaving(true)
    try {
      const definition = {
        id: `${targetModel}.dashboard`,
        name: viewName,
        type: 'dashboard',
        model: targetModel,
        widgets: widgets.map(({ id, ...w }) => w),
      }
      const res = await fetch('/api/maker/views/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: `${targetModel}.dashboard`,
          name: viewName,
          model: targetModel,
          type: 'dashboard',
          module: 'maker',
          definition,
        }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Dashboard saved')
        setDirty(false)
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const widgetIcon = (type: string) => {
    switch (type) {
      case 'metric': return <Hash className="h-4 w-4" />
      case 'chart': return <BarChart3 className="h-4 w-4" />
      case 'list': return <List className="h-4 w-4" />
      default: return null
    }
  }

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar title="Dashboard Designer" onSave={handleSave} saving={saving} />

      <div className="flex-1 flex overflow-hidden">
        {/* Canvas */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-4 flex items-center gap-3">
            <Input
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              className="w-64"
              placeholder="Dashboard name"
            />
            <div className="flex gap-1">
              <Button variant="outline" size="sm" onClick={() => addWidget('metric')}>
                <Hash className="h-4 w-4 mr-1" /> Metric
              </Button>
              <Button variant="outline" size="sm" onClick={() => addWidget('chart')}>
                <BarChart3 className="h-4 w-4 mr-1" /> Chart
              </Button>
              <Button variant="outline" size="sm" onClick={() => addWidget('list')}>
                <List className="h-4 w-4 mr-1" /> List
              </Button>
            </div>
          </div>

          {/* Grid Preview */}
          <div className="grid grid-cols-12 gap-3 auto-rows-[140px]">
            {widgets.map((widget) => (
              <div
                key={widget.id}
                className={cn(
                  'border rounded-lg p-3 flex flex-col cursor-pointer transition-colors',
                  editWidget?.id === widget.id ? 'border-primary bg-primary/5' : 'hover:border-muted-foreground/50'
                )}
                style={{
                  gridColumn: `span ${widget.colspan}`,
                  gridRow: `span ${widget.rowspan}`,
                }}
                onClick={() => setEditWidget(widget)}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {widgetIcon(widget.type)}
                    <span className="text-xs font-medium truncate">{widget.title || `${widget.type} widget`}</span>
                  </div>
                  <Button variant="ghost" size="icon" className="h-5 w-5" onClick={(e) => { e.stopPropagation(); removeWidget(widget.id) }}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <Badge variant="outline" className="text-[10px]">{widget.type}</Badge>
                    {widget.model && <p className="text-[10px] mt-1 font-mono">{widget.model}</p>}
                  </div>
                </div>
              </div>
            ))}
            {widgets.length === 0 && (
              <div className="col-span-12 flex items-center justify-center border border-dashed rounded-lg py-12">
                <div className="text-center text-muted-foreground">
                  <LayoutGrid className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm">Add widgets using the buttons above</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Properties Panel */}
        <div className="w-[260px] border-l bg-muted/20 overflow-y-auto">
          <div className="p-3 border-b">
            <h4 className="text-xs font-medium text-muted-foreground uppercase">Widget Properties</h4>
          </div>
          {editWidget ? (
            <div className="p-3 space-y-3">
              <div>
                <Label className="text-xs">Title</Label>
                <Input value={editWidget.title} onChange={(e) => updateWidget(editWidget.id, { title: e.target.value })} className="h-8" />
              </div>
              <div>
                <Label className="text-xs">Model</Label>
                <Select value={editWidget.model} onValueChange={(v) => updateWidget(editWidget.id, { model: v })}>
                  <SelectTrigger className="h-8"><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    {registeredModels.map((m) => (
                      <SelectItem key={m.tableName} value={m.tableName}>{m.className}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Colspan</Label>
                  <Input type="number" min={1} max={12} value={editWidget.colspan} onChange={(e) => updateWidget(editWidget.id, { colspan: parseInt(e.target.value) || 3 })} className="h-8" />
                </div>
                <div>
                  <Label className="text-xs">Rowspan</Label>
                  <Input type="number" min={1} max={4} value={editWidget.rowspan} onChange={(e) => updateWidget(editWidget.id, { rowspan: parseInt(e.target.value) || 1 })} className="h-8" />
                </div>
              </div>

              {editWidget.type === 'metric' && (
                <>
                  <div>
                    <Label className="text-xs">Measure Field</Label>
                    <Input value={editWidget.measure?.field || ''} onChange={(e) => updateWidget(editWidget.id, { measure: { field: e.target.value, fn: editWidget.measure?.fn || 'count' } })} className="h-8" placeholder="e.g., id" />
                  </div>
                  <div>
                    <Label className="text-xs">Aggregate Function</Label>
                    <Select value={editWidget.measure?.fn || 'count'} onValueChange={(v) => updateWidget(editWidget.id, { measure: { field: editWidget.measure?.field || 'id', fn: v } })}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="count">Count</SelectItem>
                        <SelectItem value="sum">Sum</SelectItem>
                        <SelectItem value="avg">Average</SelectItem>
                        <SelectItem value="min">Min</SelectItem>
                        <SelectItem value="max">Max</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Format</Label>
                    <Select value={editWidget.format || 'integer'} onValueChange={(v) => updateWidget(editWidget.id, { format: v })}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="integer">Integer</SelectItem>
                        <SelectItem value="currency">Currency</SelectItem>
                        <SelectItem value="percent">Percent</SelectItem>
                        <SelectItem value="decimal">Decimal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {editWidget.type === 'chart' && (
                <>
                  <div>
                    <Label className="text-xs">Chart Type</Label>
                    <Select value={editWidget.chartType || 'bar'} onValueChange={(v) => updateWidget(editWidget.id, { chartType: v })}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bar">Bar</SelectItem>
                        <SelectItem value="line">Line</SelectItem>
                        <SelectItem value="donut">Donut</SelectItem>
                        <SelectItem value="pie">Pie</SelectItem>
                        <SelectItem value="area">Area</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Group By Field</Label>
                    <Input value={editWidget.groupBy || ''} onChange={(e) => updateWidget(editWidget.id, { groupBy: e.target.value })} className="h-8" />
                  </div>
                  <div>
                    <Label className="text-xs">Measure Field</Label>
                    <Input value={editWidget.measure?.field || ''} onChange={(e) => updateWidget(editWidget.id, { measure: { field: e.target.value, fn: editWidget.measure?.fn || 'count' } })} className="h-8" />
                  </div>
                </>
              )}

              {editWidget.type === 'list' && (
                <>
                  <div>
                    <Label className="text-xs">Fields (comma-separated)</Label>
                    <Input
                      value={(editWidget.fields || []).join(', ')}
                      onChange={(e) => updateWidget(editWidget.id, { fields: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                      className="h-8"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Limit</Label>
                    <Input type="number" value={editWidget.limit || 5} onChange={(e) => updateWidget(editWidget.id, { limit: parseInt(e.target.value) || 5 })} className="h-8" />
                  </div>
                </>
              )}
            </div>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">Click a widget to edit its properties.</p>
          )}
        </div>
      </div>
    </div>
  )
}
