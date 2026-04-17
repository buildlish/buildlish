import React, { useState } from 'react'
import {
  ArrowLeft, Plus, Pencil, Trash2, FileText, GripVertical,
  Shield, Link2, Hash, Settings, LayoutTemplate, List,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { ModelFieldEditor } from './ModelFieldEditor'
import { toast } from 'sonner'

// ── Types ──

interface PermissionRule {
  id: string
  role: string
  read: boolean
  create: boolean
  write: boolean
  delete: boolean
  submit: boolean
  export: boolean
}

interface DocumentLink {
  id: string
  linkDoctype: string  // table name of related model
  linkField: string    // FK field name on the linked model
  label: string        // display label
}

const NAMING_RULES = [
  { value: 'uuid', label: 'UUID (default)' },
  { value: 'autoincrement', label: 'Auto Increment (1, 2, 3...)' },
  { value: 'sequence', label: 'Sequence (e.g., SO-00001)' },
  { value: 'field', label: 'Based on Field' },
  { value: 'expression', label: 'Expression' },
]

let _permId = 0
const newPermId = () => `perm_${++_permId}_${Date.now()}`
let _linkId = 0
const newLinkId = () => `link_${++_linkId}_${Date.now()}`

// ── Component ──

interface ModelCreatorProps {
  token: string
}

export function ModelCreator({ token }: ModelCreatorProps) {
  const currentModel = useMakerStore((s) => s.currentModel)
  const setCurrentModel = useMakerStore((s) => s.setCurrentModel)
  const setActiveTab = useMakerStore((s) => s.setActiveTab)
  const setDirty = useMakerStore((s) => s.setDirty)
  const models = useMakerStore((s) => s.models)
  const setModels = useMakerStore((s) => s.setModels)
  const registeredModels = useMakerStore((s) => s.registeredModels)

  const [saving, setSaving] = useState(false)
  const [fieldEditorOpen, setFieldEditorOpen] = useState(false)
  const [editingField, setEditingField] = useState<{ name: string; definition: Record<string, any> } | null>(null)
  const [editorTab, setEditorTab] = useState('fields')

  // Local state for sub-features not in main model shape
  const [namingRule, setNamingRule] = useState('uuid')
  const [namingField, setNamingField] = useState('')
  const [sequencePrefix, setSequencePrefix] = useState('')
  const [titleField, setTitleField] = useState('')
  const [searchFields, setSearchFields] = useState('')
  const [isSubmittable, setIsSubmittable] = useState(false)
  const [isSingle, setIsSingle] = useState(false)
  const [isChildTable, setIsChildTable] = useState(false)
  const [trackChanges, setTrackChanges] = useState(true)
  const [quickEntry, setQuickEntry] = useState(false)
  const [permissions, setPermissions] = useState<PermissionRule[]>([
    { id: newPermId(), role: 'admin', read: true, create: true, write: true, delete: true, submit: false, export: true },
  ])
  const [documentLinks, setDocumentLinks] = useState<DocumentLink[]>([])

  if (!currentModel) return null

  const model = currentModel

  const updateModel = (updates: Partial<typeof model>) => {
    setCurrentModel({ ...model, ...updates })
    setDirty(true)
  }

  const handleNameChange = (name: string) => {
    const tableName = 'mkr_' + name.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/_$/, '')
    const className = 'Mkr' + name.replace(/[^a-zA-Z0-9]/g, '').replace(/^./, (c) => c.toUpperCase())
    updateModel({ name, tableName, className })
  }

  const handleSave = async () => {
    if (!model.name.trim()) {
      toast.error('Model name is required')
      return
    }
    if (!model.tableName.startsWith('mkr_')) {
      toast.error('Table name must start with mkr_')
      return
    }

    setSaving(true)
    try {
      const isNew = !model.id
      const url = isNew ? '/api/maker/models' : `/api/maker/models/${model.id}`
      const method = isNew ? 'POST' : 'PUT'

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: model.name,
          tableName: model.tableName,
          className: model.className,
          description: model.description,
          schema: model.schema,
          options: {
            ...model.options,
            isSubmittable,
            isSingle,
            isChildTable,
            trackChanges,
            quickEntry,
            namingRule,
            namingField: namingRule === 'field' ? namingField : undefined,
            sequencePrefix: namingRule === 'sequence' ? sequencePrefix : undefined,
            titleField: titleField || undefined,
            searchFields: searchFields ? searchFields.split(',').map((s) => s.trim()) : undefined,
            permissions,
            documentLinks,
          },
          workflow: model.workflow,
          relations: model.relations,
          appId: model.appId,
          sequence: model.sequence,
        }),
      })

      const data = await res.json()
      if (data.success) {
        const savedModel = data.data
        setCurrentModel(savedModel)
        setDirty(false)
        toast.success(isNew ? 'Model created' : 'Model updated')

        const listRes = await fetch('/api/maker/models', {
          headers: { Authorization: `Bearer ${token}` },
        })
        const listData = await listRes.json()
        if (listData.success) setModels(listData.data || [])
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save model')
    } finally {
      setSaving(false)
    }
  }

  const handleActivate = async () => {
    if (!model.id) {
      toast.error('Save the model first')
      return
    }
    try {
      const res = await fetch(`/api/maker/models/${model.id}/activate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setCurrentModel({ ...model, status: 'active' })
        toast.success('Model activated — table created')
      } else {
        toast.error(data.error || 'Activation failed')
      }
    } catch {
      toast.error('Activation failed')
    }
  }

  const handleGenerateViews = async () => {
    if (!model.id) return
    try {
      const res = await fetch(`/api/maker/models/${model.id}/generate-views`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Views generated')
      } else {
        toast.error(data.error || 'Failed to generate views')
      }
    } catch {
      toast.error('Failed to generate views')
    }
  }

  const handleAddField = (fieldName: string, fieldDef: Record<string, any>) => {
    updateModel({ schema: { ...model.schema, [fieldName]: fieldDef } })
  }

  const handleEditField = (fieldName: string, fieldDef: Record<string, any>) => {
    updateModel({ schema: { ...model.schema, [fieldName]: fieldDef } })
  }

  const handleRemoveField = (fieldName: string) => {
    const newSchema = { ...model.schema }
    delete newSchema[fieldName]
    updateModel({ schema: newSchema })
  }

  // ── Permission helpers ──
  const addPermission = () => {
    setPermissions((prev) => [...prev, { id: newPermId(), role: '', read: true, create: false, write: false, delete: false, submit: false, export: false }])
    setDirty(true)
  }
  const removePermission = (id: string) => {
    setPermissions((prev) => prev.filter((p) => p.id !== id))
    setDirty(true)
  }
  const updatePermission = (id: string, key: keyof PermissionRule, value: any) => {
    setPermissions((prev) => prev.map((p) => p.id === id ? { ...p, [key]: value } : p))
    setDirty(true)
  }

  // ── Document Link helpers ──
  const addDocumentLink = () => {
    setDocumentLinks((prev) => [...prev, { id: newLinkId(), linkDoctype: '', linkField: '', label: '' }])
    setDirty(true)
  }
  const removeDocumentLink = (id: string) => {
    setDocumentLinks((prev) => prev.filter((l) => l.id !== id))
    setDirty(true)
  }
  const updateDocumentLink = (id: string, key: keyof DocumentLink, value: string) => {
    setDocumentLinks((prev) => prev.map((l) => l.id === id ? { ...l, [key]: value } : l))
    setDirty(true)
  }

  const schemaFields = Object.entries(model.schema || {}).filter(
    ([k]) => !['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'companyId'].includes(k)
  )

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar
        title={model.id ? `${model.name}` : 'New Model'}
        onSave={handleSave}
        saving={saving}
        onDeploy={model.id && model.status !== 'active' ? handleActivate : undefined}
      />

      <div className="flex-1 overflow-hidden flex">
        {/* Main content area */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-6 space-y-4">
            {/* Back + status header */}
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" onClick={() => setActiveTab('models')}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <div className="flex items-center gap-2">
                {model.id && (
                  <Badge variant={model.status === 'active' ? 'default' : 'secondary'}>
                    {model.status}
                  </Badge>
                )}
                {model.status === 'active' && (
                  <>
                    <Button variant="outline" size="sm" onClick={handleGenerateViews}>
                      <FileText className="h-3.5 w-3.5 mr-1" /> Generate Views
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => {
                      useMakerStore.getState().setTargetModel(model.tableName)
                      setActiveTab('form-designer')
                    }}>
                      <LayoutTemplate className="h-3.5 w-3.5 mr-1" /> Form Designer
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => {
                      useMakerStore.getState().setTargetModel(model.tableName)
                      setActiveTab('list-designer')
                    }}>
                      <List className="h-3.5 w-3.5 mr-1" /> List Designer
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Model header card */}
            <Card>
              <CardContent className="pt-6">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Name</Label>
                    <Input
                      value={model.name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="e.g., Purchase Order"
                      className="font-semibold"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Module</Label>
                    <Select value={model.appId || '__none__'} onValueChange={(v) => updateModel({ appId: v === '__none__' ? null : v })}>
                      <SelectTrigger><SelectValue placeholder="Select module" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">No Module</SelectItem>
                        <SelectItem value="maker">Maker</SelectItem>
                        <SelectItem value="crm">CRM</SelectItem>
                        <SelectItem value="sales">Sales</SelectItem>
                        <SelectItem value="base">Base</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Description</Label>
                    <Input
                      value={model.description}
                      onChange={(e) => updateModel({ description: e.target.value })}
                      placeholder="Short description"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mt-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Table Name</Label>
                    <Input value={model.tableName} onChange={(e) => updateModel({ tableName: e.target.value })} className="font-mono text-xs" />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Class Name</Label>
                    <Input value={model.className} onChange={(e) => updateModel({ className: e.target.value })} className="font-mono text-xs" />
                  </div>
                  <div className="flex items-end gap-4">
                    <div className="flex items-center gap-2">
                      <Switch checked={isSubmittable} onCheckedChange={(v) => { setIsSubmittable(v); setDirty(true) }} />
                      <Label className="text-xs">Submittable</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={isChildTable} onCheckedChange={(v) => { setIsChildTable(v); setDirty(true) }} />
                      <Label className="text-xs">Child Table</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={isSingle} onCheckedChange={(v) => { setIsSingle(v); setDirty(true) }} />
                      <Label className="text-xs">Single</Label>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Tabbed editor — ERPNext Model style */}
            <Tabs value={editorTab} onValueChange={setEditorTab} className="w-full">
              <TabsList>
                <TabsTrigger value="fields" className="gap-1.5">
                  <GripVertical className="h-3.5 w-3.5" /> Fields
                  <Badge variant="secondary" className="text-[10px] h-4 px-1 ml-1">{schemaFields.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="naming" className="gap-1.5">
                  <Hash className="h-3.5 w-3.5" /> Naming
                </TabsTrigger>
                <TabsTrigger value="settings" className="gap-1.5">
                  <Settings className="h-3.5 w-3.5" /> Settings
                </TabsTrigger>
                <TabsTrigger value="permissions" className="gap-1.5">
                  <Shield className="h-3.5 w-3.5" /> Permissions
                  <Badge variant="secondary" className="text-[10px] h-4 px-1 ml-1">{permissions.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="links" className="gap-1.5">
                  <Link2 className="h-3.5 w-3.5" /> Links
                  <Badge variant="secondary" className="text-[10px] h-4 px-1 ml-1">{documentLinks.length}</Badge>
                </TabsTrigger>
              </TabsList>

              {/* ── Fields Tab ── */}
              <TabsContent value="fields">
                <Card>
                  <CardHeader className="pb-3 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-sm">Fields</CardTitle>
                      <CardDescription className="text-xs">Define the schema for this Model. Drag to reorder.</CardDescription>
                    </div>
                    <Button size="sm" onClick={() => { setEditingField(null); setFieldEditorOpen(true) }}>
                      <Plus className="h-4 w-4 mr-1" /> Add Field
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-8"></TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Label</TableHead>
                          <TableHead className="text-center">Req</TableHead>
                          <TableHead>Relation</TableHead>
                          <TableHead className="text-right w-20">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {schemaFields.map(([name, def]: [string, any]) => (
                          <TableRow key={name} className="group">
                            <TableCell className="px-2">
                              <GripVertical className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-grab" />
                            </TableCell>
                            <TableCell className="font-mono text-xs">{name}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px]">{def.type}</Badge>
                            </TableCell>
                            <TableCell className="text-sm">{def.string || '-'}</TableCell>
                            <TableCell className="text-center">
                              {def.required && <Badge variant="destructive" className="text-[9px] px-1">*</Badge>}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">{def.relation || def.reference?.table || '-'}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => { setEditingField({ name, definition: def }); setFieldEditorOpen(true) }}
                                >
                                  <Pencil className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => handleRemoveField(name)}
                                >
                                  <Trash2 className="h-3 w-3 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {schemaFields.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                              No fields yet. Click "Add Field" to start building your Model.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── Naming Tab ── */}
              <TabsContent value="naming">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Naming Rule</CardTitle>
                    <CardDescription className="text-xs">How records of this Model are identified.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs text-muted-foreground">Naming Rule</Label>
                        <Select value={namingRule} onValueChange={(v) => { setNamingRule(v); setDirty(true) }}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {NAMING_RULES.map((r) => (
                              <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {namingRule === 'field' && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Name Field</Label>
                          <Select value={namingField} onValueChange={(v) => { setNamingField(v); setDirty(true) }}>
                            <SelectTrigger><SelectValue placeholder="Select field" /></SelectTrigger>
                            <SelectContent>
                              {schemaFields.map(([name]) => (
                                <SelectItem key={name} value={name}>{name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {namingRule === 'sequence' && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Prefix</Label>
                          <Input
                            value={sequencePrefix}
                            onChange={(e) => { setSequencePrefix(e.target.value); setDirty(true) }}
                            placeholder="e.g., PO-"
                            className="font-mono"
                          />
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            Preview: {sequencePrefix || 'PO-'}00001
                          </p>
                        </div>
                      )}
                    </div>

                    <Separator />

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs text-muted-foreground">Title Field</Label>
                        <Select value={titleField || '__none__'} onValueChange={(v) => { setTitleField(v === '__none__' ? '' : v); setDirty(true) }}>
                          <SelectTrigger><SelectValue placeholder="Select title field" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">None (use name)</SelectItem>
                            {schemaFields.filter(([, d]) => d.type === 'string').map(([name]) => (
                              <SelectItem key={name} value={name}>{name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-[10px] text-muted-foreground mt-0.5">The field shown as the record title</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Search Fields</Label>
                        <Input
                          value={searchFields}
                          onChange={(e) => { setSearchFields(e.target.value); setDirty(true) }}
                          placeholder="e.g., name, email, phone"
                        />
                        <p className="text-[10px] text-muted-foreground mt-0.5">Comma-separated fields for link field search</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── Settings Tab ── */}
              <TabsContent value="settings">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Settings</CardTitle>
                    <CardDescription className="text-xs">Configure behavior and features for this Model.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                      {/* Left column */}
                      <div className="space-y-4">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Data</Label>
                        {([
                          ['timestamps', 'Track Created/Updated timestamps'],
                          ['softDelete', 'Soft Delete (mark as deleted)'],
                          ['audit', 'Audit Trail (log all changes)'],
                        ] as const).map(([key, label]) => (
                          <div key={key} className="flex items-center justify-between">
                            <Label className="text-sm">{label}</Label>
                            <Switch
                              checked={model.options[key]}
                              onCheckedChange={(v) => updateModel({ options: { ...model.options, [key]: v } })}
                            />
                          </div>
                        ))}
                        <div className="flex items-center justify-between">
                          <Label className="text-sm">Track Changes</Label>
                          <Switch checked={trackChanges} onCheckedChange={(v) => { setTrackChanges(v); setDirty(true) }} />
                        </div>
                      </div>

                      {/* Right column */}
                      <div className="space-y-4">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Security & Performance</Label>
                        {([
                          ['acl', 'Access Control (role-based permissions)'],
                          ['multiTenant', 'Multi-Tenant (company-scoped)'],
                          ['cache', 'Enable Caching'],
                        ] as const).map(([key, label]) => (
                          <div key={key} className="flex items-center justify-between">
                            <Label className="text-sm">{label}</Label>
                            <Switch
                              checked={model.options[key]}
                              onCheckedChange={(v) => updateModel({ options: { ...model.options, [key]: v } })}
                            />
                          </div>
                        ))}
                        <div className="flex items-center justify-between">
                          <Label className="text-sm">Quick Entry Dialog</Label>
                          <Switch checked={quickEntry} onCheckedChange={(v) => { setQuickEntry(v); setDirty(true) }} />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── Permissions Tab ── */}
              <TabsContent value="permissions">
                <Card>
                  <CardHeader className="pb-3 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-sm">Permission Rules</CardTitle>
                      <CardDescription className="text-xs">Define role-based access for this Model.</CardDescription>
                    </div>
                    <Button size="sm" variant="outline" onClick={addPermission}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Rule
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Role</TableHead>
                          <TableHead className="text-center">Read</TableHead>
                          <TableHead className="text-center">Create</TableHead>
                          <TableHead className="text-center">Write</TableHead>
                          <TableHead className="text-center">Delete</TableHead>
                          {isSubmittable && <TableHead className="text-center">Submit</TableHead>}
                          <TableHead className="text-center">Export</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {permissions.map((perm) => (
                          <TableRow key={perm.id}>
                            <TableCell>
                              <Input
                                value={perm.role}
                                onChange={(e) => updatePermission(perm.id, 'role', e.target.value)}
                                placeholder="Role name"
                                className="h-7 text-xs w-32"
                              />
                            </TableCell>
                            {(['read', 'create', 'write', 'delete'] as const).map((action) => (
                              <TableCell key={action} className="text-center">
                                <Switch
                                  checked={perm[action]}
                                  onCheckedChange={(v) => updatePermission(perm.id, action, v)}
                                />
                              </TableCell>
                            ))}
                            {isSubmittable && (
                              <TableCell className="text-center">
                                <Switch checked={perm.submit} onCheckedChange={(v) => updatePermission(perm.id, 'submit', v)} />
                              </TableCell>
                            )}
                            <TableCell className="text-center">
                              <Switch checked={perm.export} onCheckedChange={(v) => updatePermission(perm.id, 'export', v)} />
                            </TableCell>
                            <TableCell>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removePermission(perm.id)}>
                                <Trash2 className="h-3 w-3 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── Links Tab (Smart Buttons / Document Links) ── */}
              <TabsContent value="links">
                <Card>
                  <CardHeader className="pb-3 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-sm">Document Links (Smart Buttons)</CardTitle>
                      <CardDescription className="text-xs">
                        Show related record counts at the top of the form. E.g., "5 Sales Orders"
                      </CardDescription>
                    </div>
                    <Button size="sm" variant="outline" onClick={addDocumentLink}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Link
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Linked Model</TableHead>
                          <TableHead>Link Field</TableHead>
                          <TableHead>Label</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {documentLinks.map((link) => (
                          <TableRow key={link.id}>
                            <TableCell>
                              <Select value={link.linkDoctype || '__none__'} onValueChange={(v) => updateDocumentLink(link.id, 'linkDoctype', v === '__none__' ? '' : v)}>
                                <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Select model" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__none__">Select...</SelectItem>
                                  {registeredModels.map((m) => (
                                    <SelectItem key={m.tableName} value={m.tableName}>{m.className}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Input
                                value={link.linkField}
                                onChange={(e) => updateDocumentLink(link.id, 'linkField', e.target.value)}
                                placeholder="e.g., customerId"
                                className="h-7 text-xs font-mono"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={link.label}
                                onChange={(e) => updateDocumentLink(link.id, 'label', e.target.value)}
                                placeholder="e.g., Sales Orders"
                                className="h-7 text-xs"
                              />
                            </TableCell>
                            <TableCell>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeDocumentLink(link.id)}>
                                <Trash2 className="h-3 w-3 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                        {documentLinks.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center text-muted-foreground py-6 text-xs">
                              No document links configured. Add links to show Smart Buttons on the form.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      <ModelFieldEditor
        open={fieldEditorOpen}
        onClose={() => { setFieldEditorOpen(false); setEditingField(null) }}
        onSave={editingField ? handleEditField : handleAddField}
        existingField={editingField}
      />
    </div>
  )
}
