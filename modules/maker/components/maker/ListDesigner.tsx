import React, { useState, useEffect } from 'react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { GripVertical, Plus, Trash2, List, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'

interface ColumnDef {
  id: string
  fieldName: string
  label: string
  visible: boolean
  sortable: boolean
  width?: string
}

interface FilterDef {
  id: string
  name: string
  domain: any[]
  default: boolean
}

interface ListDesignerProps {
  token: string
}

export function ListDesigner({ token }: ListDesignerProps) {
  const targetModel = useMakerStore((s) => s.targetModel)
  const registeredModels = useMakerStore((s) => s.registeredModels)
  const setTargetModel = useMakerStore((s) => s.setTargetModel)
  const setDirty = useMakerStore((s) => s.setDirty)

  const [columns, setColumns] = useState<ColumnDef[]>([])
  const [filters, setFilters] = useState<FilterDef[]>([])
  const [orderBy, setOrderBy] = useState<string[]>([])
  const [limit, setLimit] = useState(20)
  const [viewId, setViewId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [availableFields, setAvailableFields] = useState<string[]>([])

  useEffect(() => {
    if (!targetModel) return
    loadView()
  }, [targetModel])

  const resolveModelName = (): string => {
    if (!targetModel) return ''
    if (/[A-Z]/.test(targetModel)) return targetModel
    const modelInfo = registeredModels.find((m) => m.tableName === targetModel)
    return modelInfo?.className || targetModel
  }

  const loadView = async () => {
    if (!targetModel) return
    try {
      const modelName = resolveModelName()

      // Use the standard view API (same as FormDesigner)
      const res = await fetch(`/api/views/${encodeURIComponent(modelName)}/list`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.ok) {
        const data = await res.json()
        if (data.data) {
          const def = data.data
          setViewId(def.id)
          const cols = Object.entries(def.fields || {}).map(([name, fd]: [string, any], idx) => ({
            id: `col_${idx}`,
            fieldName: name,
            label: fd.string || name,
            visible: true,
            sortable: true,
            width: fd.width,
          }))
          setColumns(cols)
          setFilters((def.filters || []).map((f: any, i: number) => ({ ...f, id: `flt_${i}` })))
          setOrderBy(def.orderBy || [])
          setLimit(def.limit || 20)

          // Available fields = all fields from enriched view minus already placed columns
          const allFields = Object.keys(def.fields || {})
          // Also check model schema for fields not in the view definition
          const modelDef = registeredModels.find((m) => m.tableName === targetModel)
          const schemaFields = modelDef ? Object.keys(modelDef.schema) : []
          const allKnown = Array.from(new Set([...allFields, ...schemaFields]))
          const used = cols.map((c) => c.fieldName)
          const system = ['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'companyId']
          setAvailableFields(allKnown.filter((f) => !used.includes(f) && !system.includes(f)))
          return
        }
      }

      // Fallback: try maker custom route
      const fallbackRes = await fetch(`/api/maker/views/${encodeURIComponent(modelName)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const fallbackData = await fallbackRes.json()
      if (fallbackData.success && fallbackData.data) {
        const listView = fallbackData.data.find((v: any) => v.type === 'list')
        if (listView) {
          setViewId(listView.id)
          const def = typeof listView.definition === 'string' ? JSON.parse(listView.definition) : listView.definition
          const cols = Object.entries(def.fields || {}).map(([name, fd]: [string, any], idx) => ({
            id: `col_${idx}`,
            fieldName: name,
            label: fd.string || name,
            visible: true,
            sortable: true,
            width: fd.width,
          }))
          setColumns(cols)

          const modelDef = registeredModels.find((m) => m.tableName === targetModel)
          if (modelDef) {
            const used = cols.map((c) => c.fieldName)
            const all = Object.keys(modelDef.schema).filter((k) =>
              !['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'companyId'].includes(k)
            )
            setAvailableFields(all.filter((f) => !used.includes(f)))
          }
        }
      }
    } catch {
      toast.error('Failed to load view')
    }
  }

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return
    const newCols = [...columns]
    const [moved] = newCols.splice(result.source.index, 1)
    newCols.splice(result.destination.index, 0, moved)
    setColumns(newCols)
    setDirty(true)
  }

  const addColumn = (fieldName: string) => {
    setColumns((prev) => [...prev, {
      id: `col_${Date.now()}`,
      fieldName,
      label: fieldName.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      visible: true,
      sortable: true,
    }])
    setAvailableFields((prev) => prev.filter((f) => f !== fieldName))
    setDirty(true)
  }

  const removeColumn = (id: string) => {
    const col = columns.find((c) => c.id === id)
    if (col) {
      setAvailableFields((prev) => [...prev, col.fieldName])
    }
    setColumns((prev) => prev.filter((c) => c.id !== id))
    setDirty(true)
  }

  const handleSave = async () => {
    if (!viewId) return
    setSaving(true)
    try {
      const operations = [{
        op: 'replace_columns',
        fields: Object.fromEntries(
          columns.filter((c) => c.visible).map((c) => [c.fieldName, {
            type: 'string',
            string: c.label,
            ...(c.width ? { width: c.width } : {}),
          }])
        ),
        filters,
        orderBy,
        limit,
      }]
      const res = await fetch(`/api/maker/views/${viewId}/customize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ model: targetModel, operations }),
      })
      const data = await res.json()
      if (data.success) {
        setDirty(false)
        toast.success('List view saved')
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  if (!targetModel) {
    return (
      <div className="flex flex-col h-full">
        <MakerToolbar title="List Designer" />
        <div className="flex-1 flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="p-6 text-center space-y-4">
              <List className="h-10 w-10 mx-auto text-muted-foreground" />
              <h3 className="font-semibold">Select a Model</h3>
              <p className="text-sm text-muted-foreground">Choose a model to configure its list view columns, filters, and sorting.</p>
              <Select onValueChange={(v) => setTargetModel(v)}>
                <SelectTrigger><SelectValue placeholder="Choose model..." /></SelectTrigger>
                <SelectContent>
                  {registeredModels.map((m) => (
                    <SelectItem key={m.tableName} value={m.tableName}>{m.className} ({m.tableName})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar title={`List Designer: ${targetModel}`} onSave={handleSave} saving={saving} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="grid grid-cols-3 gap-6">
          {/* Column Configuration */}
          <Card className="col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Columns (drag to reorder)</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="columns">
                  {(provided) => (
                    <div ref={provided.innerRef} {...provided.droppableProps}>
                      {columns.map((col, idx) => (
                        <Draggable key={col.id} draggableId={col.id} index={idx}>
                          {(provided) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className="flex items-center gap-2 px-4 py-2 border-b"
                            >
                              <div {...provided.dragHandleProps}>
                                <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                              </div>
                              <span className="font-mono text-xs w-32 truncate">{col.fieldName}</span>
                              <Input
                                value={col.label}
                                onChange={(e) => {
                                  setColumns((prev) => prev.map((c) => c.id === col.id ? { ...c, label: e.target.value } : c))
                                  setDirty(true)
                                }}
                                className="h-7 text-xs flex-1"
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => {
                                  setColumns((prev) => prev.map((c) => c.id === col.id ? { ...c, visible: !c.visible } : c))
                                  setDirty(true)
                                }}
                              >
                                {col.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeColumn(col.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            </CardContent>
          </Card>

          {/* Available Fields & Settings */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Available Fields</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 max-h-48 overflow-y-auto">
                {availableFields.map((f) => (
                  <button
                    key={f}
                    className="w-full text-left px-2 py-1 rounded text-xs font-mono hover:bg-muted flex items-center gap-1"
                    onClick={() => addColumn(f)}
                  >
                    <Plus className="h-3 w-3 text-muted-foreground" />
                    {f}
                  </button>
                ))}
                {availableFields.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-2">All fields added</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs">Page Size</Label>
                  <Input
                    type="number"
                    value={limit}
                    onChange={(e) => { setLimit(parseInt(e.target.value) || 20); setDirty(true) }}
                    className="h-8"
                  />
                </div>
                <div>
                  <Label className="text-xs">Default Sort</Label>
                  <Select
                    value={orderBy[0] || ''}
                    onValueChange={(v) => { setOrderBy([v]); setDirty(true) }}
                  >
                    <SelectTrigger className="h-8"><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent>
                      {columns.map((c) => (
                        <SelectItem key={c.fieldName} value={c.fieldName}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
