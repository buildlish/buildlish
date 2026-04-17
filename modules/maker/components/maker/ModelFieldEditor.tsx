import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'

const FIELD_TYPES = [
  // Text
  { value: 'string', label: 'Data', group: 'Text' },
  { value: 'text', label: 'Text', group: 'Text' },
  { value: 'html', label: 'Text Editor (HTML)', group: 'Text' },
  { value: 'email', label: 'Email', group: 'Text' },
  { value: 'phone', label: 'Phone', group: 'Text' },
  { value: 'url', label: 'URL', group: 'Text' },
  { value: 'slug', label: 'Slug', group: 'Text' },
  { value: 'password', label: 'Password', group: 'Text' },
  // Numeric
  { value: 'integer', label: 'Int', group: 'Number' },
  { value: 'decimal', label: 'Decimal', group: 'Number' },
  { value: 'float', label: 'Float', group: 'Number' },
  { value: 'money', label: 'Currency', group: 'Number' },
  { value: 'rating', label: 'Rating', group: 'Number' },
  // Date/Time
  { value: 'date', label: 'Date', group: 'Date' },
  { value: 'time', label: 'Time', group: 'Date' },
  { value: 'timestamptz', label: 'DateTime', group: 'Date' },
  // Choice
  { value: 'boolean', label: 'Check', group: 'Choice' },
  { value: 'enum', label: 'Select', group: 'Choice' },
  // Relation
  { value: 'many2one', label: 'Link (Many2One)', group: 'Relation' },
  { value: 'one2many', label: 'Table (One2Many)', group: 'Relation' },
  { value: 'many2many', label: 'Table MultiSelect', group: 'Relation' },
  // Other
  { value: 'uuid', label: 'UUID', group: 'Other' },
  { value: 'jsonb', label: 'JSON', group: 'Other' },
  { value: 'file', label: 'Attach', group: 'Other' },
  { value: 'image', label: 'Attach Image', group: 'Other' },
  { value: 'color', label: 'Color', group: 'Other' },
]

interface FieldDef {
  name: string
  type: string
  string: string
  required: boolean
  unique: boolean
  default: string
  enum: string[]
  enumName: string
  relation: string
  foreignKey: string
  length: number | null
  // ERPNext-inspired additions
  hidden: boolean
  readonly: boolean
  description: string
  depends_on: string
  mandatory_depends_on: string
  read_only_depends_on: string
  fetch_from: string
  in_list_view: boolean
  in_standard_filter: boolean
  allow_in_quick_entry: boolean
  translate: boolean
  no_copy: boolean
  bold: boolean
  search_index: boolean
}

const emptyField: FieldDef = {
  name: '',
  type: 'string',
  string: '',
  required: false,
  unique: false,
  default: '',
  enum: [],
  enumName: '',
  relation: '',
  foreignKey: '',
  length: null,
  hidden: false,
  readonly: false,
  description: '',
  depends_on: '',
  mandatory_depends_on: '',
  read_only_depends_on: '',
  fetch_from: '',
  in_list_view: false,
  in_standard_filter: false,
  allow_in_quick_entry: false,
  translate: false,
  no_copy: false,
  bold: false,
  search_index: false,
}

interface ModelFieldEditorProps {
  open: boolean
  onClose: () => void
  onSave: (fieldName: string, fieldDef: Record<string, any>) => void
  existingField?: { name: string; definition: Record<string, any> } | null
}

export function ModelFieldEditor({ open, onClose, onSave, existingField }: ModelFieldEditorProps) {
  const [field, setField] = useState<FieldDef>({ ...emptyField })
  const [enumInput, setEnumInput] = useState('')
  const [fieldTab, setFieldTab] = useState('basic')

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      if (existingField) {
        const def = existingField.definition
        setField({
          name: existingField.name,
          type: def.type || 'string',
          string: def.string || '',
          required: def.required || false,
          unique: def.unique || false,
          default: def.default || '',
          enum: def.enum || [],
          enumName: def.enumName || '',
          relation: def.relation || '',
          foreignKey: def.foreignKey || '',
          length: def.length || null,
          hidden: def.hidden || false,
          readonly: def.readonly || false,
          description: def.description || '',
          depends_on: def.depends_on || '',
          mandatory_depends_on: def.mandatory_depends_on || '',
          read_only_depends_on: def.read_only_depends_on || '',
          fetch_from: def.fetch_from || '',
          in_list_view: def.in_list_view || false,
          in_standard_filter: def.in_standard_filter || false,
          allow_in_quick_entry: def.allow_in_quick_entry || false,
          translate: def.translate || false,
          no_copy: def.no_copy || false,
          bold: def.bold || false,
          search_index: def.search_index || false,
        })
      } else {
        setField({ ...emptyField })
      }
      setFieldTab('basic')
      setEnumInput('')
    }
  }, [open, existingField])

  const handleSave = () => {
    if (!field.name.trim()) return

    const def: Record<string, any> = { type: field.type }
    if (field.string) def.string = field.string
    if (field.required) def.required = true
    if (field.unique) def.unique = true
    if (field.default) def.default = field.default
    if (field.length) def.length = field.length
    if (field.hidden) def.hidden = true
    if (field.readonly) def.readonly = true
    if (field.description) def.description = field.description
    if (field.depends_on) def.depends_on = field.depends_on
    if (field.mandatory_depends_on) def.mandatory_depends_on = field.mandatory_depends_on
    if (field.read_only_depends_on) def.read_only_depends_on = field.read_only_depends_on
    if (field.fetch_from) def.fetch_from = field.fetch_from
    if (field.in_list_view) def.in_list_view = true
    if (field.in_standard_filter) def.in_standard_filter = true
    if (field.allow_in_quick_entry) def.allow_in_quick_entry = true
    if (field.translate) def.translate = true
    if (field.no_copy) def.no_copy = true
    if (field.bold) def.bold = true
    if (field.search_index) def.search_index = true

    if (field.type === 'enum' && field.enum.length > 0) {
      def.enum = field.enum
      if (field.enumName) def.enumName = field.enumName
    }
    if (['many2one', 'one2many', 'many2many'].includes(field.type) && field.relation) {
      def.relation = field.relation
      if (field.type === 'many2one') {
        def.reference = { table: field.relation, field: 'id', onDelete: 'SET NULL' }
      }
      if (field.foreignKey) def.foreignKey = field.foreignKey
    }

    onSave(field.name, def)
    onClose()
  }

  const addEnumValue = () => {
    if (enumInput.trim() && !field.enum.includes(enumInput.trim())) {
      setField((f) => ({ ...f, enum: [...f.enum, enumInput.trim()] }))
      setEnumInput('')
    }
  }

  const removeEnumValue = (val: string) => {
    setField((f) => ({ ...f, enum: f.enum.filter((v) => v !== val) }))
  }

  const needsRelation = ['many2one', 'one2many', 'many2many'].includes(field.type)

  // Group field types
  const groups = Array.from(new Set(FIELD_TYPES.map((t) => t.group)))

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{existingField ? 'Edit Field' : 'Add Field'}</DialogTitle>
        </DialogHeader>

        <Tabs value={fieldTab} onValueChange={setFieldTab} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="basic" className="text-xs">Basic</TabsTrigger>
            <TabsTrigger value="options" className="text-xs">Options</TabsTrigger>
            <TabsTrigger value="display" className="text-xs">Display</TabsTrigger>
            <TabsTrigger value="rules" className="text-xs">Rules</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 mt-3">
            {/* ── Basic Tab ── */}
            <TabsContent value="basic" className="m-0 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Field Name</Label>
                  <Input
                    value={field.name}
                    onChange={(e) => setField((f) => ({ ...f, name: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') }))}
                    placeholder="fieldName"
                    disabled={!!existingField}
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Label</Label>
                  <Input
                    value={field.string}
                    onChange={(e) => setField((f) => ({ ...f, string: e.target.value }))}
                    placeholder="Display Label"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={field.type} onValueChange={(v) => setField((f) => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {groups.map((group) => (
                      <React.Fragment key={group}>
                        <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase">{group}</div>
                        {FIELD_TYPES.filter((t) => t.group === group).map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </React.Fragment>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Default Value</Label>
                  <Input
                    value={field.default}
                    onChange={(e) => setField((f) => ({ ...f, default: e.target.value }))}
                    placeholder="Optional"
                  />
                </div>
                {field.type === 'string' && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Max Length</Label>
                    <Input
                      type="number"
                      value={field.length || ''}
                      onChange={(e) => setField((f) => ({ ...f, length: e.target.value ? parseInt(e.target.value) : null }))}
                      placeholder="255"
                    />
                  </div>
                )}
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Description</Label>
                <Textarea
                  value={field.description}
                  onChange={(e) => setField((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Help text shown below the field"
                  rows={2}
                />
              </div>

              <div className="flex gap-6">
                <div className="flex items-center gap-2">
                  <Switch checked={field.required} onCheckedChange={(v) => setField((f) => ({ ...f, required: v }))} />
                  <Label className="text-xs">Mandatory</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={field.unique} onCheckedChange={(v) => setField((f) => ({ ...f, unique: v }))} />
                  <Label className="text-xs">Unique</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={field.readonly} onCheckedChange={(v) => setField((f) => ({ ...f, readonly: v }))} />
                  <Label className="text-xs">Read Only</Label>
                </div>
              </div>
            </TabsContent>

            {/* ── Options Tab (type-specific) ── */}
            <TabsContent value="options" className="m-0 space-y-4">
              {field.type === 'enum' && (
                <div className="space-y-3">
                  <Label className="text-xs text-muted-foreground">Select Options</Label>
                  <div className="flex gap-2">
                    <Input
                      value={enumInput}
                      onChange={(e) => setEnumInput(e.target.value)}
                      placeholder="Add option..."
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addEnumValue())}
                      className="text-xs"
                    />
                    <Button variant="outline" size="sm" onClick={addEnumValue}>Add</Button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {field.enum.map((val) => (
                      <Badge key={val} variant="secondary" className="text-xs gap-1">
                        {val}
                        <button onClick={() => removeEnumValue(val)} className="text-muted-foreground hover:text-destructive ml-0.5">&times;</button>
                      </Badge>
                    ))}
                    {field.enum.length === 0 && <p className="text-xs text-muted-foreground">No options added</p>}
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Enum Type Name</Label>
                    <Input
                      value={field.enumName}
                      onChange={(e) => setField((f) => ({ ...f, enumName: e.target.value }))}
                      placeholder="e.g., order_status_enum"
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {needsRelation && (
                <div className="space-y-3">
                  <Label className="text-xs text-muted-foreground">Relation</Label>
                  <div>
                    <Label className="text-xs text-muted-foreground">Linked Table</Label>
                    <Input
                      value={field.relation}
                      onChange={(e) => setField((f) => ({ ...f, relation: e.target.value }))}
                      placeholder="e.g., companies"
                      className="font-mono text-xs"
                    />
                  </div>
                  {(field.type === 'one2many' || field.type === 'many2many') && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Foreign Key Field</Label>
                      <Input
                        value={field.foreignKey}
                        onChange={(e) => setField((f) => ({ ...f, foreignKey: e.target.value }))}
                        placeholder="e.g., orderId"
                        className="font-mono text-xs"
                      />
                    </div>
                  )}
                  {field.type === 'many2one' && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Fetch From</Label>
                      <Input
                        value={field.fetch_from}
                        onChange={(e) => setField((f) => ({ ...f, fetch_from: e.target.value }))}
                        placeholder="e.g., customerId.name"
                        className="font-mono text-xs"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Auto-populate this field from the linked record</p>
                    </div>
                  )}
                </div>
              )}

              {!needsRelation && field.type !== 'enum' && (
                <p className="text-sm text-muted-foreground py-4 text-center">No type-specific options for {field.type} fields.</p>
              )}
            </TabsContent>

            {/* ── Display Tab ── */}
            <TabsContent value="display" className="m-0 space-y-4">
              <Label className="text-xs font-medium text-muted-foreground uppercase">Visibility</Label>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Hidden</Label>
                  <Switch checked={field.hidden} onCheckedChange={(v) => setField((f) => ({ ...f, hidden: v }))} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Bold Label</Label>
                  <Switch checked={field.bold} onCheckedChange={(v) => setField((f) => ({ ...f, bold: v }))} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Translatable</Label>
                  <Switch checked={field.translate} onCheckedChange={(v) => setField((f) => ({ ...f, translate: v }))} />
                </div>
              </div>

              <Separator />
              <Label className="text-xs font-medium text-muted-foreground uppercase">List & Filter</Label>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs">In List View</Label>
                    <p className="text-[10px] text-muted-foreground">Show as column in list view</p>
                  </div>
                  <Switch checked={field.in_list_view} onCheckedChange={(v) => setField((f) => ({ ...f, in_list_view: v }))} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs">In Standard Filter</Label>
                    <p className="text-[10px] text-muted-foreground">Show as quick filter in list</p>
                  </div>
                  <Switch checked={field.in_standard_filter} onCheckedChange={(v) => setField((f) => ({ ...f, in_standard_filter: v }))} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs">Allow in Quick Entry</Label>
                    <p className="text-[10px] text-muted-foreground">Show in the quick-create dialog</p>
                  </div>
                  <Switch checked={field.allow_in_quick_entry} onCheckedChange={(v) => setField((f) => ({ ...f, allow_in_quick_entry: v }))} />
                </div>
              </div>

              <Separator />
              <Label className="text-xs font-medium text-muted-foreground uppercase">Data</Label>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs">Don't Copy</Label>
                    <p className="text-[10px] text-muted-foreground">Skip when duplicating records</p>
                  </div>
                  <Switch checked={field.no_copy} onCheckedChange={(v) => setField((f) => ({ ...f, no_copy: v }))} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs">Search Index</Label>
                    <p className="text-[10px] text-muted-foreground">Create DB index for faster search</p>
                  </div>
                  <Switch checked={field.search_index} onCheckedChange={(v) => setField((f) => ({ ...f, search_index: v }))} />
                </div>
              </div>
            </TabsContent>

            {/* ── Rules Tab ── */}
            <TabsContent value="rules" className="m-0 space-y-4">
              <Label className="text-xs font-medium text-muted-foreground uppercase">Conditional Logic</Label>
              <div>
                <Label className="text-xs text-muted-foreground">Depends On (Visible When)</Label>
                <Input
                  value={field.depends_on}
                  onChange={(e) => setField((f) => ({ ...f, depends_on: e.target.value }))}
                  placeholder="e.g., [['status','=','active']]"
                  className="font-mono text-xs"
                />
                <p className="text-[10px] text-muted-foreground mt-0.5">Domain expression — field is visible only when this evaluates to true</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Mandatory Depends On</Label>
                <Input
                  value={field.mandatory_depends_on}
                  onChange={(e) => setField((f) => ({ ...f, mandatory_depends_on: e.target.value }))}
                  placeholder="e.g., [['type','=','company']]"
                  className="font-mono text-xs"
                />
                <p className="text-[10px] text-muted-foreground mt-0.5">Field becomes mandatory when this evaluates to true</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Read Only Depends On</Label>
                <Input
                  value={field.read_only_depends_on}
                  onChange={(e) => setField((f) => ({ ...f, read_only_depends_on: e.target.value }))}
                  placeholder="e.g., [['status','=','locked']]"
                  className="font-mono text-xs"
                />
                <p className="text-[10px] text-muted-foreground mt-0.5">Field becomes read-only when this evaluates to true</p>
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!field.name.trim()}>
            {existingField ? 'Update Field' : 'Add Field'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
