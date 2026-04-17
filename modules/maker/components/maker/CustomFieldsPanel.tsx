import React, { useState, useEffect, useMemo } from 'react'
import { Plus, Pencil, Trash2, RefreshCw, Search, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const FIELD_TYPES = [
  'string', 'text', 'integer', 'decimal', 'float', 'money', 'boolean',
  'date', 'time', 'timestamptz', 'email', 'phone', 'url', 'uuid',
  'enum', 'jsonb', 'json', 'password', 'color', 'slug', 'file', 'rating',
  'html', 'many2one',
]

interface FieldRow {
  name: string
  label: string
  type: string
  isCustom: boolean
  customId?: string
  relation?: string
  required?: boolean
  primary?: boolean
  readonly?: boolean
  definition: Record<string, any>
}

interface CustomFieldDef {
  id?: string
  tableName: string
  fieldName: string
  label: string
  fieldType: string
  definition: Record<string, any>
  relationTable: string
  status: string
}

const emptyField = (): CustomFieldDef => ({
  tableName: '',
  fieldName: 'x_',
  label: '',
  fieldType: 'string',
  definition: { type: 'string' },
  relationTable: '',
  status: 'active',
})

interface CustomFieldsPanelProps {
  token: string
}

export function CustomFieldsPanel({ token }: CustomFieldsPanelProps) {
  const registeredModels = useMakerStore((s) => s.registeredModels)

  const [customFields, setCustomFields] = useState<any[]>([])
  const [selectedModel, setSelectedModel] = useState('__all__')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState('__all__')
  const [loading, setLoading] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [current, setCurrent] = useState<CustomFieldDef | null>(null)
  const [saving, setSaving] = useState(false)

  const loadCustomFields = async (tableName?: string) => {
    setLoading(true)
    try {
      const query = tableName ? `?tableName=${tableName}` : ''
      const res = await fetch(`/api/maker/fields${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) setCustomFields(data.data || [])
    } catch {
      toast.error('Failed to load custom fields')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomFields(selectedModel !== '__all__' ? selectedModel : undefined)
  }, [selectedModel])

  // Build combined field list: schema fields + custom fields
  const allFields: FieldRow[] = useMemo(() => {
    if (selectedModel === '__all__') {
      // Show only custom fields when no model selected
      return customFields.map((f) => ({
        name: f.fieldName,
        label: f.label,
        type: f.fieldType,
        isCustom: true,
        customId: f.id,
        relation: f.relationTable,
        definition: f.definition || {},
      }))
    }

    const modelInfo = registeredModels.find((m) => m.tableName === selectedModel)
    const schema = (modelInfo as any)?.schema || {}
    const rows: FieldRow[] = []

    // Add schema fields
    for (const [fieldName, def] of Object.entries(schema)) {
      const d = def as Record<string, any>
      rows.push({
        name: fieldName,
        label: d.string || fieldName,
        type: d.type || 'string',
        isCustom: false,
        relation: d.relation || d.reference?.table,
        required: d.required,
        primary: d.primary,
        readonly: d.readonly || d.compute,
        definition: d,
      })
    }

    // Add custom fields (override if already in schema, or append)
    for (const cf of customFields) {
      if (cf.tableName !== selectedModel) continue
      const existingIdx = rows.findIndex((r) => r.name === cf.fieldName)
      const customRow: FieldRow = {
        name: cf.fieldName,
        label: cf.label,
        type: cf.fieldType,
        isCustom: true,
        customId: cf.id,
        relation: cf.relationTable,
        definition: cf.definition || {},
      }
      if (existingIdx >= 0) {
        rows[existingIdx] = customRow
      } else {
        rows.push(customRow)
      }
    }

    return rows
  }, [selectedModel, registeredModels, customFields])

  // Apply search + type filter
  const filteredFields = useMemo(() => {
    let result = allFields
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.label.toLowerCase().includes(q) ||
          f.type.toLowerCase().includes(q),
      )
    }
    if (filterType !== '__all__') {
      result = result.filter((f) => f.type === filterType)
    }
    return result
  }, [allFields, searchQuery, filterType])

  const handleSave = async () => {
    if (!current || !current.tableName || !current.fieldName || !current.label) {
      toast.error('Table, field name, and label are required')
      return
    }
    if (!current.fieldName.startsWith('x_')) {
      toast.error('Custom field names must start with x_')
      return
    }
    setSaving(true)
    try {
      const isNew = !current.id
      const url = isNew ? '/api/maker/fields' : `/api/maker/fields/${current.id}`
      const method = isNew ? 'POST' : 'PUT'

      const definition: Record<string, any> = {
        type: current.fieldType,
        string: current.label,
      }
      if (current.fieldType === 'many2one' && current.relationTable) {
        definition.relation = current.relationTable
        definition.reference = { table: current.relationTable, field: 'id', onDelete: 'SET NULL' }
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          tableName: current.tableName,
          fieldName: current.fieldName,
          label: current.label,
          fieldType: current.fieldType,
          definition,
          relationTable: current.relationTable,
        }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(isNew ? 'Custom field created' : 'Custom field updated')
        setDialog(false)
        setCurrent(null)
        loadCustomFields(selectedModel !== '__all__' ? selectedModel : undefined)
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/maker/fields/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Field deactivated')
        loadCustomFields(selectedModel !== '__all__' ? selectedModel : undefined)
      }
    } catch {
      toast.error('Failed to delete')
    }
  }

  // Collect unique types for filter
  const availableTypes = useMemo(() => {
    const types = new Set(allFields.map((f) => f.type))
    return Array.from(types).sort()
  }, [allFields])

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar title="Fields" />

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* Filters row */}
        <div className="flex items-center gap-3 flex-wrap">
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select model..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Models (custom only)</SelectItem>
              {registeredModels.map((m) => (
                <SelectItem key={m.tableName} value={m.tableName}>
                  {m.className} ({m.tableName})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search fields..."
              className="pl-8 w-48"
            />
          </div>

          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Types</SelectItem>
              {availableTypes.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadCustomFields(selectedModel !== '__all__' ? selectedModel : undefined)}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <div className="flex-1" />

          <span className="text-xs text-muted-foreground">
            {filteredFields.length} field{filteredFields.length !== 1 ? 's' : ''}
          </span>

          <Button
            size="sm"
            onClick={() => {
              setCurrent({
                ...emptyField(),
                tableName: selectedModel !== '__all__' ? selectedModel : '',
              })
              setDialog(true)
            }}
          >
            <Plus className="h-4 w-4 mr-1" />
            Add Custom Field
          </Button>
        </div>

        {/* Fields table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Field Name</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Relation</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFields.map((f) => (
                  <TableRow key={f.name} className={cn(f.isCustom && 'bg-primary/5')}>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs">{f.name}</span>
                        {f.isCustom && (
                          <Badge variant="outline" className="text-[10px] px-1 py-0 bg-primary/10 text-primary border-primary/20">
                            custom
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{f.label}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{f.type}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {f.relation || '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {f.primary && (
                          <Badge variant="secondary" className="text-[10px] px-1 py-0">PK</Badge>
                        )}
                        {f.required && (
                          <Badge variant="secondary" className="text-[10px] px-1 py-0">req</Badge>
                        )}
                        {f.readonly && (
                          <Badge variant="secondary" className="text-[10px] px-1 py-0">ro</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {f.isCustom ? (
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => {
                              setCurrent({
                                id: f.customId,
                                tableName: selectedModel !== '__all__' ? selectedModel : '',
                                fieldName: f.name,
                                label: f.label,
                                fieldType: f.type,
                                definition: f.definition,
                                relationTable: f.relation || '',
                                status: 'active',
                              })
                              setDialog(true)
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => f.customId && handleDelete(f.customId)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-muted-foreground inline-block" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredFields.length === 0 && !loading && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      {selectedModel === '__all__'
                        ? 'No custom fields found. Select a model to see all fields.'
                        : 'No fields match your search.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{current?.id ? 'Edit Custom Field' : 'New Custom Field'}</DialogTitle>
          </DialogHeader>
          {current && (
            <div className="space-y-3">
              <div>
                <Label>Target Model</Label>
                <Select
                  value={current.tableName}
                  onValueChange={(v) => setCurrent((p) => (p ? { ...p, tableName: v } : p))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select model..." />
                  </SelectTrigger>
                  <SelectContent>
                    {registeredModels.map((m) => (
                      <SelectItem key={m.tableName} value={m.tableName}>
                        {m.className} ({m.tableName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Field Name</Label>
                  <Input
                    value={current.fieldName}
                    onChange={(e) =>
                      setCurrent((p) =>
                        p ? { ...p, fieldName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') } : p,
                      )
                    }
                    placeholder="x_custom_field"
                    className="font-mono"
                  />
                  <p className="text-[10px] text-muted-foreground mt-0.5">Must start with x_</p>
                </div>
                <div>
                  <Label>Label</Label>
                  <Input
                    value={current.label}
                    onChange={(e) => setCurrent((p) => (p ? { ...p, label: e.target.value } : p))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Field Type</Label>
                  <Select
                    value={current.fieldType}
                    onValueChange={(v) => setCurrent((p) => (p ? { ...p, fieldType: v } : p))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {current.fieldType === 'many2one' && (
                  <div>
                    <Label>Relation Table</Label>
                    <Select
                      value={current.relationTable}
                      onValueChange={(v) => setCurrent((p) => (p ? { ...p, relationTable: v } : p))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {registeredModels.map((m) => (
                          <SelectItem key={m.tableName} value={m.tableName}>
                            {m.className}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
