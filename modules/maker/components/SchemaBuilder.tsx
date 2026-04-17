import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  Plus, Trash2, GripVertical, Download, Upload, Rocket,
  ChevronRight, ChevronDown, Database, Table2, Columns3,
  X, Check, AlertCircle, Loader2, Eye, EyeOff,
  Link2, Type, Hash, Calendar, ToggleLeft, Palette,
  Star, FileText, Code2, Globe, Mail, Phone, Lock,
  ArrowRight, Maximize2, Minimize2, Search, Copy,
  MoreHorizontal, Pencil, Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
  SelectGroup, SelectLabel,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// ── Types ──────────────────────────────────────────────────────────

interface SchemaField {
  id: string
  name: string
  type: FieldType
  required: boolean
  unique: boolean
  reference?: string      // table name for many2one
  enumValues?: string[]   // for enum type
  defaultValue?: string
  description?: string
}

interface EntityPosition {
  x: number
  y: number
}

interface SchemaEntity {
  id: string
  name: string
  tableName: string
  className: string
  fields: SchemaField[]
  position: EntityPosition
  collapsed: boolean
}

interface Relationship {
  id: string
  fromEntityId: string
  fromFieldId: string
  toEntityId: string
}

interface ExistingModel {
  tableName: string
  className: string
  name: string
}

interface DeployResult {
  entityId: string
  modelId?: string
  status: 'success' | 'error'
  message: string
}

type FieldType =
  | 'string' | 'text' | 'integer' | 'decimal' | 'float' | 'money'
  | 'boolean' | 'date' | 'time' | 'timestamptz' | 'email' | 'phone'
  | 'url' | 'uuid' | 'enum' | 'jsonb' | 'password' | 'color'
  | 'slug' | 'file' | 'rating' | 'html' | 'many2one'

const FIELD_TYPES: { value: FieldType; label: string; group: string; icon: React.ElementType }[] = [
  { value: 'string', label: 'String', group: 'Text', icon: Type },
  { value: 'text', label: 'Text', group: 'Text', icon: FileText },
  { value: 'html', label: 'HTML', group: 'Text', icon: Code2 },
  { value: 'email', label: 'Email', group: 'Text', icon: Mail },
  { value: 'phone', label: 'Phone', group: 'Text', icon: Phone },
  { value: 'url', label: 'URL', group: 'Text', icon: Globe },
  { value: 'slug', label: 'Slug', group: 'Text', icon: Link2 },
  { value: 'password', label: 'Password', group: 'Text', icon: Lock },
  { value: 'integer', label: 'Integer', group: 'Number', icon: Hash },
  { value: 'decimal', label: 'Decimal', group: 'Number', icon: Hash },
  { value: 'float', label: 'Float', group: 'Number', icon: Hash },
  { value: 'money', label: 'Money', group: 'Number', icon: Hash },
  { value: 'rating', label: 'Rating', group: 'Number', icon: Star },
  { value: 'date', label: 'Date', group: 'Date/Time', icon: Calendar },
  { value: 'time', label: 'Time', group: 'Date/Time', icon: Calendar },
  { value: 'timestamptz', label: 'DateTime', group: 'Date/Time', icon: Calendar },
  { value: 'boolean', label: 'Boolean', group: 'Choice', icon: ToggleLeft },
  { value: 'enum', label: 'Enum', group: 'Choice', icon: Columns3 },
  { value: 'many2one', label: 'Reference (Many2One)', group: 'Relation', icon: Link2 },
  { value: 'uuid', label: 'UUID', group: 'Other', icon: Hash },
  { value: 'jsonb', label: 'JSON', group: 'Other', icon: Code2 },
  { value: 'file', label: 'File', group: 'Other', icon: FileText },
  { value: 'color', label: 'Color', group: 'Other', icon: Palette },
]

const FIELD_TYPE_GROUPS = ['Text', 'Number', 'Date/Time', 'Choice', 'Relation', 'Other'] as const

const FIELD_TYPE_COLORS: Record<string, string> = {
  Text: 'text-blue-500',
  Number: 'text-emerald-500',
  'Date/Time': 'text-amber-500',
  Choice: 'text-purple-500',
  Relation: 'text-rose-500',
  Other: 'text-slate-500',
}

// ── Helpers ────────────────────────────────────────────────────────

let _idCounter = 0
function uid(prefix = 'sb') {
  return `${prefix}_${++_idCounter}_${Date.now().toString(36)}`
}

function toSnakeCase(str: string): string {
  return str
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/^_/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}

function toPascalCase(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9]/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('')
}

function toTableName(name: string): string {
  const snake = toSnakeCase(name)
  return snake.startsWith('mkr_') ? snake : `mkr_${snake}`
}

function fieldTypeGroup(type: FieldType): string {
  return FIELD_TYPES.find((ft) => ft.value === type)?.group ?? 'Other'
}

function fieldTypeIcon(type: FieldType): React.ElementType {
  return FIELD_TYPES.find((ft) => ft.value === type)?.icon ?? Type
}

function createEmptyField(): SchemaField {
  return {
    id: uid('fld'),
    name: '',
    type: 'string',
    required: false,
    unique: false,
  }
}

function createEmptyEntity(index: number): SchemaEntity {
  const name = `NewEntity${index}`
  return {
    id: uid('ent'),
    name,
    tableName: toTableName(name),
    className: `Mkr${toPascalCase(name)}`,
    fields: [
      {
        id: uid('fld'),
        name: 'name',
        type: 'string',
        required: true,
        unique: false,
        description: 'Display name',
      },
    ],
    position: { x: 80 + (index % 4) * 340, y: 80 + Math.floor(index / 4) * 300 },
    collapsed: false,
  }
}

// ── Subcomponents ──────────────────────────────────────────────────

interface EntityCardFieldRowProps {
  field: SchemaField
  isSelected: boolean
  onSelect: () => void
  onDelete: () => void
  entityId: string
}

function EntityCardFieldRow({ field, isSelected, onSelect, onDelete }: EntityCardFieldRowProps) {
  const Icon = fieldTypeIcon(field.type)
  const group = fieldTypeGroup(field.type)

  return (
    <div
      className={cn(
        'group flex items-center gap-1.5 px-2 py-1 text-xs rounded-sm cursor-pointer transition-colors',
        isSelected
          ? 'bg-primary/10 text-primary ring-1 ring-primary/20'
          : 'hover:bg-accent/60'
      )}
      onClick={(e) => { e.stopPropagation(); onSelect() }}
    >
      <Icon className={cn('h-3 w-3 shrink-0', FIELD_TYPE_COLORS[group])} />
      <span className="truncate flex-1 font-medium">{field.name || 'unnamed'}</span>
      {field.required && (
        <span className="text-destructive text-[10px] font-bold shrink-0">*</span>
      )}
      {field.type === 'many2one' && field.reference && (
        <Badge variant="outline" className="text-[9px] h-4 px-1 shrink-0">
          {field.reference}
        </Badge>
      )}
      <button
        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-destructive/10 hover:text-destructive transition-opacity shrink-0"
        onClick={(e) => { e.stopPropagation(); onDelete() }}
        title="Remove field"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}

// ── SVG relationship lines ─────────────────────────────────────────

interface RelationshipLinesProps {
  entities: SchemaEntity[]
  existingModels: ExistingModel[]
  canvasOffset: { x: number; y: number }
  zoom: number
}

function RelationshipLines({ entities, canvasOffset, zoom }: RelationshipLinesProps) {
  const lines = useMemo(() => {
    const result: { key: string; x1: number; y1: number; x2: number; y2: number; label: string }[] = []

    for (const entity of entities) {
      for (const field of entity.fields) {
        if (field.type !== 'many2one' || !field.reference) continue

        const targetEntity = entities.find((e) => e.tableName === field.reference)
        if (!targetEntity) continue

        const fromX = entity.position.x + 280
        const fromFieldIndex = entity.fields.indexOf(field)
        const fromY = entity.position.y + 44 + (entity.collapsed ? 0 : fromFieldIndex * 28 + 14)

        const toX = targetEntity.position.x
        const toY = targetEntity.position.y + 20

        result.push({
          key: `${entity.id}-${field.id}-${targetEntity.id}`,
          x1: fromX,
          y1: fromY,
          x2: toX,
          y2: toY,
          label: field.name,
        })
      }
    }

    return result
  }, [entities])

  if (lines.length === 0) return null

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      style={{
        width: '100%',
        height: '100%',
        transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px) scale(${zoom})`,
        transformOrigin: '0 0',
      }}
    >
      <defs>
        <marker
          id="arrowhead"
          markerWidth="8"
          markerHeight="6"
          refX="8"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L8,3 L0,6 Z" className="fill-muted-foreground/60" />
        </marker>
      </defs>
      {lines.map((line) => {
        const dx = line.x2 - line.x1
        const cpOffset = Math.min(Math.abs(dx) * 0.5, 120)
        const cp1x = line.x1 + cpOffset
        const cp2x = line.x2 - cpOffset

        return (
          <g key={line.key}>
            <path
              d={`M ${line.x1} ${line.y1} C ${cp1x} ${line.y1}, ${cp2x} ${line.y2}, ${line.x2} ${line.y2}`}
              fill="none"
              className="stroke-muted-foreground/40"
              strokeWidth={1.5}
              strokeDasharray="6 3"
              markerEnd="url(#arrowhead)"
            />
            <text
              x={(line.x1 + line.x2) / 2}
              y={(line.y1 + line.y2) / 2 - 6}
              textAnchor="middle"
              className="fill-muted-foreground/60 text-[10px]"
            >
              {line.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// ── Field Editor Panel ─────────────────────────────────────────────

interface FieldEditorPanelProps {
  field: SchemaField
  entityName: string
  existingModels: ExistingModel[]
  localEntities: SchemaEntity[]
  onChange: (updates: Partial<SchemaField>) => void
  onClose: () => void
}

function FieldEditorPanel({
  field, entityName, existingModels, localEntities, onChange, onClose,
}: FieldEditorPanelProps) {
  const [enumInput, setEnumInput] = useState('')

  const allReferenceTargets = useMemo(() => {
    const fromLocal = localEntities.map((e) => ({
      tableName: e.tableName,
      label: `${e.name} (${e.tableName})`,
      isLocal: true,
    }))
    const fromExisting = existingModels.map((m) => ({
      tableName: m.tableName,
      label: `${m.name} (${m.tableName})`,
      isLocal: false,
    }))
    const seen = new Set<string>()
    const combined: typeof fromLocal = []
    for (const item of [...fromLocal, ...fromExisting]) {
      if (!seen.has(item.tableName)) {
        seen.add(item.tableName)
        combined.push(item)
      }
    }
    return combined
  }, [localEntities, existingModels])

  const handleAddEnumValue = () => {
    const val = enumInput.trim()
    if (!val) return
    if (field.enumValues?.includes(val)) {
      toast.error('Duplicate enum value')
      return
    }
    onChange({ enumValues: [...(field.enumValues || []), val] })
    setEnumInput('')
  }

  const handleRemoveEnumValue = (val: string) => {
    onChange({ enumValues: (field.enumValues || []).filter((v) => v !== val) })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <Pencil className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold truncate">Edit Field</h3>
            <p className="text-xs text-muted-foreground truncate">{entityName}</p>
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Field Name */}
          <div className="space-y-1.5">
            <Label className="text-xs">Field Name</Label>
            <Input
              value={field.name}
              onChange={(e) => onChange({ name: toSnakeCase(e.target.value) })}
              placeholder="field_name"
              className="h-8 text-sm"
            />
            <p className="text-[10px] text-muted-foreground">
              Use snake_case. This becomes the database column name.
            </p>
          </div>

          {/* Field Type */}
          <div className="space-y-1.5">
            <Label className="text-xs">Type</Label>
            <Select
              value={field.type}
              onValueChange={(v) => {
                const updates: Partial<SchemaField> = { type: v as FieldType }
                if (v !== 'many2one') updates.reference = undefined
                if (v !== 'enum') updates.enumValues = undefined
                onChange(updates)
              }}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FIELD_TYPE_GROUPS.map((group) => (
                  <SelectGroup key={group}>
                    <SelectLabel className="text-xs">{group}</SelectLabel>
                    {FIELD_TYPES.filter((ft) => ft.group === group).map((ft) => {
                      const Icon = ft.icon
                      return (
                        <SelectItem key={ft.value} value={ft.value}>
                          <span className="flex items-center gap-2">
                            <Icon className={cn('h-3.5 w-3.5', FIELD_TYPE_COLORS[ft.group])} />
                            {ft.label}
                          </span>
                        </SelectItem>
                      )
                    })}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-xs">Description</Label>
            <Input
              value={field.description || ''}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder="Optional description"
              className="h-8 text-sm"
            />
          </div>

          {/* Default Value */}
          <div className="space-y-1.5">
            <Label className="text-xs">Default Value</Label>
            <Input
              value={field.defaultValue || ''}
              onChange={(e) => onChange({ defaultValue: e.target.value })}
              placeholder="e.g. 0, true, now()"
              className="h-8 text-sm"
            />
          </div>

          <Separator />

          {/* Constraints */}
          <div className="space-y-3">
            <Label className="text-xs font-semibold">Constraints</Label>
            <div className="flex items-center justify-between">
              <Label className="text-xs font-normal">Required</Label>
              <Switch
                checked={field.required}
                onCheckedChange={(v) => onChange({ required: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs font-normal">Unique</Label>
              <Switch
                checked={field.unique}
                onCheckedChange={(v) => onChange({ unique: v })}
              />
            </div>
          </div>

          {/* Many2One reference */}
          {field.type === 'many2one' && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Reference Model</Label>
                <Select
                  value={field.reference || ''}
                  onValueChange={(v) => onChange({ reference: v })}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select target model..." />
                  </SelectTrigger>
                  <SelectContent>
                    {allReferenceTargets.length === 0 ? (
                      <SelectItem value="__none" disabled>No models available</SelectItem>
                    ) : (
                      <>
                        {allReferenceTargets.filter((t) => t.isLocal).length > 0 && (
                          <SelectGroup>
                            <SelectLabel className="text-xs">Schema Entities</SelectLabel>
                            {allReferenceTargets.filter((t) => t.isLocal).map((t) => (
                              <SelectItem key={t.tableName} value={t.tableName}>{t.label}</SelectItem>
                            ))}
                          </SelectGroup>
                        )}
                        {allReferenceTargets.filter((t) => !t.isLocal).length > 0 && (
                          <SelectGroup>
                            <SelectLabel className="text-xs">Existing Models</SelectLabel>
                            {allReferenceTargets.filter((t) => !t.isLocal).map((t) => (
                              <SelectItem key={t.tableName} value={t.tableName}>{t.label}</SelectItem>
                            ))}
                          </SelectGroup>
                        )}
                      </>
                    )}
                  </SelectContent>
                </Select>
                {!field.reference && (
                  <p className="text-[10px] text-amber-500 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    A reference target is required for many2one fields.
                  </p>
                )}
              </div>
            </>
          )}

          {/* Enum values */}
          {field.type === 'enum' && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Enum Values</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={enumInput}
                    onChange={(e) => setEnumInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddEnumValue() } }}
                    placeholder="Add value..."
                    className="h-8 text-sm flex-1"
                  />
                  <Button size="sm" variant="outline" onClick={handleAddEnumValue} className="h-8">
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                {field.enumValues && field.enumValues.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {field.enumValues.map((val) => (
                      <Badge key={val} variant="secondary" className="text-xs gap-1 pr-1">
                        {val}
                        <button
                          onClick={() => handleRemoveEnumValue(val)}
                          className="hover:text-destructive rounded-full"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
                {(!field.enumValues || field.enumValues.length === 0) && (
                  <p className="text-[10px] text-amber-500 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    Add at least one enum value.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────

interface SchemaBuilderProps {
  token: string
}

export function SchemaBuilder({ token }: SchemaBuilderProps) {
  // ── State ──
  const [entities, setEntities] = useState<SchemaEntity[]>([])
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null)
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null)
  const [existingModels, setExistingModels] = useState<ExistingModel[]>([])
  const [loadingModels, setLoadingModels] = useState(false)

  // Canvas state
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })

  // Drag state
  const [draggingEntityId, setDraggingEntityId] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })

  // Deploy state
  const [deploying, setDeploying] = useState(false)
  const [deployResults, setDeployResults] = useState<DeployResult[]>([])
  const [showDeployDialog, setShowDeployDialog] = useState(false)

  // Import/Export
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [importJson, setImportJson] = useState('')
  const [importError, setImportError] = useState('')

  // New entity dialog
  const [showNewEntityDialog, setShowNewEntityDialog] = useState(false)
  const [newEntityName, setNewEntityName] = useState('')

  // Search in entity panel
  const [entitySearch, setEntitySearch] = useState('')

  // Refs
  const canvasRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── Derived ──
  const selectedEntity = useMemo(
    () => entities.find((e) => e.id === selectedEntityId) ?? null,
    [entities, selectedEntityId],
  )

  const selectedField = useMemo(() => {
    if (!selectedEntity || !selectedFieldId) return null
    return selectedEntity.fields.find((f) => f.id === selectedFieldId) ?? null
  }, [selectedEntity, selectedFieldId])

  const filteredEntities = useMemo(() => {
    if (!entitySearch) return entities
    const q = entitySearch.toLowerCase()
    return entities.filter(
      (e) => e.name.toLowerCase().includes(q) || e.tableName.toLowerCase().includes(q),
    )
  }, [entities, entitySearch])

  const validationErrors = useMemo(() => {
    const errors: string[] = []
    const tableNames = new Set<string>()
    for (const entity of entities) {
      if (!entity.name.trim()) errors.push(`An entity has no name`)
      if (!entity.tableName.startsWith('mkr_')) errors.push(`${entity.name}: table name must start with mkr_`)
      if (tableNames.has(entity.tableName)) errors.push(`Duplicate table name: ${entity.tableName}`)
      tableNames.add(entity.tableName)
      if (entity.fields.length === 0) errors.push(`${entity.name}: has no fields`)
      const fieldNames = new Set<string>()
      for (const field of entity.fields) {
        if (!field.name.trim()) errors.push(`${entity.name}: a field has no name`)
        if (fieldNames.has(field.name)) errors.push(`${entity.name}: duplicate field "${field.name}"`)
        fieldNames.add(field.name)
        if (field.type === 'many2one' && !field.reference) {
          errors.push(`${entity.name}.${field.name}: many2one field needs a reference`)
        }
        if (field.type === 'enum' && (!field.enumValues || field.enumValues.length === 0)) {
          errors.push(`${entity.name}.${field.name}: enum field needs at least one value`)
        }
      }
    }
    return errors
  }, [entities])

  // ── API calls ──

  const fetchExistingModels = useCallback(async () => {
    setLoadingModels(true)
    try {
      const res = await fetch('/api/maker/schema-info', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(`Failed to fetch schema info: ${res.status}`)
      const data = await res.json()
      const models: ExistingModel[] = (data.models || data || []).map((m: any) => ({
        tableName: m.tableName || m.table_name,
        className: m.className || m.class_name || '',
        name: m.name || m.className || m.tableName,
      }))
      setExistingModels(models)
    } catch (err) {
      console.error('Failed to load existing models:', err)
      toast.error('Failed to load existing models for references')
    } finally {
      setLoadingModels(false)
    }
  }, [token])

  useEffect(() => {
    fetchExistingModels()
  }, [fetchExistingModels])

  const deploySchema = useCallback(async () => {
    if (validationErrors.length > 0) {
      toast.error(`Fix ${validationErrors.length} validation error(s) before deploying`)
      return
    }
    if (entities.length === 0) {
      toast.error('Add at least one entity before deploying')
      return
    }

    setDeploying(true)
    setDeployResults([])
    const results: DeployResult[] = []

    for (const entity of entities) {
      try {
        // Build the schema payload
        const schema: Record<string, any> = {}
        for (const field of entity.fields) {
          const def: Record<string, any> = {
            type: field.type === 'many2one' ? 'many2one' : field.type,
            required: field.required,
          }
          if (field.unique) def.unique = true
          if (field.description) def.string = field.description
          if (field.defaultValue) def.default = field.defaultValue
          if (field.type === 'many2one' && field.reference) {
            def.relation = field.reference
          }
          if (field.type === 'enum' && field.enumValues) {
            def.enum = field.enumValues
          }
          schema[field.name] = def
        }

        const body = {
          name: entity.name,
          tableName: entity.tableName,
          className: entity.className,
          schema,
          options: {
            timestamps: true,
            softDelete: true,
            audit: true,
            multiTenant: true,
            acl: true,
            cache: false,
          },
        }

        // Create model
        const createRes = await fetch('/api/maker/models', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        })

        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({ message: createRes.statusText }))
          throw new Error(err.message || err.error || `HTTP ${createRes.status}`)
        }

        const created = await createRes.json()
        const modelId = created.id || created.data?.id

        // Activate model
        if (modelId) {
          const activateRes = await fetch(`/api/maker/models/${modelId}/activate`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!activateRes.ok) {
            console.warn(`Failed to activate model ${entity.name}`)
          }

          // Generate views
          const viewsRes = await fetch(`/api/maker/models/${modelId}/generate-views`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!viewsRes.ok) {
            console.warn(`Failed to generate views for ${entity.name}`)
          }
        }

        results.push({
          entityId: entity.id,
          modelId,
          status: 'success',
          message: `${entity.name} deployed successfully`,
        })
      } catch (err: any) {
        results.push({
          entityId: entity.id,
          status: 'error',
          message: `${entity.name}: ${err.message || 'Unknown error'}`,
        })
      }
    }

    setDeployResults(results)
    setDeploying(false)
    setShowDeployDialog(true)

    const successCount = results.filter((r) => r.status === 'success').length
    const errorCount = results.filter((r) => r.status === 'error').length

    if (errorCount === 0) {
      toast.success(`All ${successCount} model(s) deployed successfully`)
    } else if (successCount > 0) {
      toast.warning(`${successCount} deployed, ${errorCount} failed`)
    } else {
      toast.error(`All ${errorCount} model(s) failed to deploy`)
    }

    fetchExistingModels()
  }, [entities, validationErrors, token, fetchExistingModels])

  // ── Entity CRUD ──

  const addEntity = useCallback((name?: string) => {
    const entityName = name || `NewEntity${entities.length + 1}`
    const entity: SchemaEntity = {
      id: uid('ent'),
      name: entityName,
      tableName: toTableName(entityName),
      className: `Mkr${toPascalCase(entityName)}`,
      fields: [
        {
          id: uid('fld'),
          name: 'name',
          type: 'string',
          required: true,
          unique: false,
          description: 'Display name',
        },
      ],
      position: {
        x: 80 + (entities.length % 4) * 340 - canvasOffset.x / zoom,
        y: 80 + Math.floor(entities.length / 4) * 300 - canvasOffset.y / zoom,
      },
      collapsed: false,
    }
    setEntities((prev) => [...prev, entity])
    setSelectedEntityId(entity.id)
    setSelectedFieldId(null)
    return entity
  }, [entities.length, canvasOffset, zoom])

  const deleteEntity = useCallback((entityId: string) => {
    setEntities((prev) => prev.filter((e) => e.id !== entityId))
    if (selectedEntityId === entityId) {
      setSelectedEntityId(null)
      setSelectedFieldId(null)
    }
  }, [selectedEntityId])

  const updateEntity = useCallback((entityId: string, updates: Partial<SchemaEntity>) => {
    setEntities((prev) =>
      prev.map((e) => (e.id === entityId ? { ...e, ...updates } : e)),
    )
  }, [])

  const duplicateEntity = useCallback((entityId: string) => {
    const source = entities.find((e) => e.id === entityId)
    if (!source) return
    const newName = `${source.name}Copy`
    const clone: SchemaEntity = {
      ...source,
      id: uid('ent'),
      name: newName,
      tableName: toTableName(newName),
      className: `Mkr${toPascalCase(newName)}`,
      fields: source.fields.map((f) => ({ ...f, id: uid('fld') })),
      position: { x: source.position.x + 30, y: source.position.y + 30 },
    }
    setEntities((prev) => [...prev, clone])
    setSelectedEntityId(clone.id)
  }, [entities])

  const renameEntity = useCallback((entityId: string, name: string) => {
    const clean = name.replace(/[^a-zA-Z0-9_ ]/g, '')
    updateEntity(entityId, {
      name: clean,
      tableName: toTableName(clean),
      className: `Mkr${toPascalCase(clean)}`,
    })
  }, [updateEntity])

  // ── Field CRUD ──

  const addField = useCallback((entityId: string) => {
    const field = createEmptyField()
    setEntities((prev) =>
      prev.map((e) =>
        e.id === entityId ? { ...e, fields: [...e.fields, field] } : e,
      ),
    )
    setSelectedEntityId(entityId)
    setSelectedFieldId(field.id)
  }, [])

  const deleteField = useCallback((entityId: string, fieldId: string) => {
    setEntities((prev) =>
      prev.map((e) =>
        e.id === entityId
          ? { ...e, fields: e.fields.filter((f) => f.id !== fieldId) }
          : e,
      ),
    )
    if (selectedFieldId === fieldId) setSelectedFieldId(null)
  }, [selectedFieldId])

  const updateField = useCallback((entityId: string, fieldId: string, updates: Partial<SchemaField>) => {
    setEntities((prev) =>
      prev.map((e) =>
        e.id === entityId
          ? {
              ...e,
              fields: e.fields.map((f) => (f.id === fieldId ? { ...f, ...updates } : f)),
            }
          : e,
      ),
    )
  }, [])

  // ── Import/Export ──

  const exportSchema = useCallback(() => {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      entities: entities.map((e) => ({
        name: e.name,
        tableName: e.tableName,
        className: e.className,
        fields: e.fields.map(({ id, ...rest }) => rest),
        position: e.position,
      })),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `schema-${Date.now()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('Schema exported')
  }, [entities])

  const importSchema = useCallback((json: string) => {
    try {
      const data = JSON.parse(json)
      if (!data.entities || !Array.isArray(data.entities)) {
        throw new Error('Invalid schema format: missing entities array')
      }
      const imported: SchemaEntity[] = data.entities.map((e: any, i: number) => ({
        id: uid('ent'),
        name: e.name || `Imported${i}`,
        tableName: e.tableName || toTableName(e.name || `imported_${i}`),
        className: e.className || `Mkr${toPascalCase(e.name || `Imported${i}`)}`,
        fields: (e.fields || []).map((f: any) => ({
          id: uid('fld'),
          name: f.name || '',
          type: f.type || 'string',
          required: f.required ?? false,
          unique: f.unique ?? false,
          reference: f.reference,
          enumValues: f.enumValues,
          defaultValue: f.defaultValue,
          description: f.description,
        })),
        position: e.position || { x: 80 + i * 340, y: 80 },
        collapsed: false,
      }))
      setEntities(imported)
      setSelectedEntityId(null)
      setSelectedFieldId(null)
      setShowImportDialog(false)
      setImportJson('')
      setImportError('')
      toast.success(`Imported ${imported.length} entities`)
    } catch (err: any) {
      setImportError(err.message || 'Invalid JSON')
    }
  }, [])

  const handleFileImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      if (text) importSchema(text)
    }
    reader.readAsText(file)
    e.target.value = ''
  }, [importSchema])

  // ── Canvas interactions ──

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.target === canvasRef.current || (e.target as HTMLElement).dataset.canvas === 'bg') {
      setIsPanning(true)
      setPanStart({ x: e.clientX - canvasOffset.x, y: e.clientY - canvasOffset.y })
      setSelectedEntityId(null)
      setSelectedFieldId(null)
    }
  }, [canvasOffset])

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      setCanvasOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      })
    }
    if (draggingEntityId) {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const x = (e.clientX - rect.left - canvasOffset.x) / zoom - dragOffset.x
      const y = (e.clientY - rect.top - canvasOffset.y) / zoom - dragOffset.y
      updateEntity(draggingEntityId, { position: { x: Math.round(x), y: Math.round(y) } })
    }
  }, [isPanning, panStart, draggingEntityId, dragOffset, canvasOffset, zoom, updateEntity])

  const handleCanvasMouseUp = useCallback(() => {
    setIsPanning(false)
    setDraggingEntityId(null)
  }, [])

  const handleEntityDragStart = useCallback((e: React.MouseEvent, entityId: string) => {
    e.stopPropagation()
    const entity = entities.find((en) => en.id === entityId)
    if (!entity) return
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const mouseX = (e.clientX - rect.left - canvasOffset.x) / zoom
    const mouseY = (e.clientY - rect.top - canvasOffset.y) / zoom
    setDragOffset({ x: mouseX - entity.position.x, y: mouseY - entity.position.y })
    setDraggingEntityId(entityId)
  }, [entities, canvasOffset, zoom])

  const handleCanvasWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY > 0 ? -0.05 : 0.05
      setZoom((prev) => Math.min(2, Math.max(0.25, prev + delta)))
    }
  }, [])

  const resetCanvasView = useCallback(() => {
    setCanvasOffset({ x: 0, y: 0 })
    setZoom(1)
  }, [])

  // ── Render helpers ──

  const renderEntityCard = (entity: SchemaEntity) => {
    const isSelected = selectedEntityId === entity.id
    const hasErrors = validationErrors.some(
      (e) => e.startsWith(entity.name + ':') || e.startsWith(entity.name + '.'),
    )

    return (
      <div
        key={entity.id}
        className={cn(
          'absolute w-[280px] rounded-lg border bg-card shadow-sm select-none transition-shadow',
          isSelected && 'ring-2 ring-primary shadow-md',
          hasErrors && 'border-destructive/50',
          draggingEntityId === entity.id && 'opacity-80 shadow-lg',
        )}
        style={{
          left: entity.position.x,
          top: entity.position.y,
          zIndex: isSelected ? 20 : draggingEntityId === entity.id ? 30 : 10,
        }}
        onClick={(e) => {
          e.stopPropagation()
          setSelectedEntityId(entity.id)
          setSelectedFieldId(null)
        }}
      >
        {/* Header */}
        <div
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-t-lg cursor-grab active:cursor-grabbing',
            'bg-muted/50 border-b border-border',
          )}
          onMouseDown={(e) => handleEntityDragStart(e, entity.id)}
        >
          <GripVertical className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
          <Database className="h-3.5 w-3.5 text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{entity.name}</p>
            <p className="text-[10px] text-muted-foreground truncate">{entity.tableName}</p>
          </div>
          <button
            className="p-0.5 hover:bg-accent rounded transition-colors shrink-0"
            onClick={(e) => {
              e.stopPropagation()
              updateEntity(entity.id, { collapsed: !entity.collapsed })
            }}
          >
            {entity.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="p-0.5 hover:bg-accent rounded transition-colors shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={() => addField(entity.id)}>
                <Plus className="h-3.5 w-3.5 mr-2" />
                Add Field
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => duplicateEntity(entity.id)}>
                <Copy className="h-3.5 w-3.5 mr-2" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => deleteEntity(entity.id)}
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Fields */}
        {!entity.collapsed && (
          <div className="px-1.5 py-1.5 space-y-0.5 max-h-[280px] overflow-y-auto">
            {entity.fields.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No fields yet</p>
            ) : (
              entity.fields.map((field) => (
                <EntityCardFieldRow
                  key={field.id}
                  field={field}
                  entityId={entity.id}
                  isSelected={selectedFieldId === field.id}
                  onSelect={() => {
                    setSelectedEntityId(entity.id)
                    setSelectedFieldId(field.id)
                  }}
                  onDelete={() => deleteField(entity.id, field.id)}
                />
              ))
            )}
          </div>
        )}

        {/* Add field footer */}
        {!entity.collapsed && (
          <div className="px-2 pb-2">
            <button
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary w-full px-2 py-1 rounded hover:bg-accent/60 transition-colors"
              onClick={(e) => { e.stopPropagation(); addField(entity.id) }}
            >
              <Plus className="h-3 w-3" />
              Add field
            </button>
          </div>
        )}
      </div>
    )
  }

  // ── Main Layout ──

  return (
    <div className="flex h-full w-full overflow-hidden bg-background text-foreground">
      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileImport}
      />

      {/* Left Panel — Entity List */}
      <div className="w-[240px] shrink-0 border-r border-border flex flex-col bg-card">
        <div className="px-3 py-3 border-b border-border space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <Table2 className="h-4 w-4 text-primary" />
              Entities
            </h2>
            <Badge variant="secondary" className="text-[10px] h-5">
              {entities.length}
            </Badge>
          </div>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={entitySearch}
              onChange={(e) => setEntitySearch(e.target.value)}
              placeholder="Search entities..."
              className="h-7 text-xs pl-7"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-2 space-y-0.5">
            {filteredEntities.length === 0 && entities.length === 0 && (
              <div className="text-center py-8 px-2">
                <Database className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No entities yet.</p>
                <p className="text-xs text-muted-foreground">Click below to add one.</p>
              </div>
            )}
            {filteredEntities.length === 0 && entities.length > 0 && entitySearch && (
              <p className="text-xs text-muted-foreground text-center py-4">No matches</p>
            )}
            {filteredEntities.map((entity) => {
              const isSelected = selectedEntityId === entity.id
              const hasErrors = validationErrors.some(
                (e) => e.startsWith(entity.name + ':') || e.startsWith(entity.name + '.'),
              )
              return (
                <button
                  key={entity.id}
                  className={cn(
                    'w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-md text-sm transition-colors',
                    isSelected
                      ? 'bg-primary/10 text-primary'
                      : 'hover:bg-accent/60 text-foreground',
                    hasErrors && 'text-destructive',
                  )}
                  onClick={() => {
                    setSelectedEntityId(entity.id)
                    setSelectedFieldId(null)
                    // Scroll into view on canvas
                  }}
                >
                  <Database className={cn('h-3.5 w-3.5 shrink-0', isSelected && 'text-primary')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium truncate">{entity.name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{entity.tableName}</p>
                  </div>
                  <Badge variant="outline" className="text-[9px] h-4 px-1 shrink-0">
                    {entity.fields.length}
                  </Badge>
                </button>
              )
            })}
          </div>
        </ScrollArea>

        {/* Entity panel footer */}
        <div className="p-2 border-t border-border space-y-1.5">
          <Button
            size="sm"
            className="w-full h-8 text-xs"
            onClick={() => {
              setNewEntityName('')
              setShowNewEntityDialog(true)
            }}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add Entity
          </Button>
        </div>
      </div>

      {/* Center — Canvas + Toolbar */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Toolbar */}
        <div className="h-11 shrink-0 border-b border-border bg-card flex items-center gap-2 px-3">
          <span className="text-sm font-semibold mr-2">Schema Builder</span>
          <Separator orientation="vertical" className="h-5" />

          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={exportSchema}>
            <Download className="h-3.5 w-3.5 mr-1" />
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => {
              setImportJson('')
              setImportError('')
              setShowImportDialog(true)
            }}
          >
            <Upload className="h-3.5 w-3.5 mr-1" />
            Import
          </Button>

          <Separator orientation="vertical" className="h-5" />

          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={resetCanvasView}
          >
            <Maximize2 className="h-3.5 w-3.5 mr-1" />
            Reset View
          </Button>
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {Math.round(zoom * 100)}%
          </span>

          <div className="flex-1" />

          {validationErrors.length > 0 && (
            <Badge variant="destructive" className="text-[10px] mr-2 gap-1">
              <AlertCircle className="h-3 w-3" />
              {validationErrors.length} issue{validationErrors.length > 1 ? 's' : ''}
            </Badge>
          )}

          {loadingModels && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground mr-2" />
          )}

          <Button
            size="sm"
            className="h-7 text-xs"
            variant="success"
            disabled={deploying || entities.length === 0}
            onClick={deploySchema}
          >
            {deploying ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <Rocket className="h-3.5 w-3.5 mr-1" />
            )}
            {deploying ? 'Deploying...' : 'Deploy'}
          </Button>
        </div>

        {/* Canvas */}
        <div
          ref={canvasRef}
          className={cn(
            'flex-1 overflow-hidden relative',
            isPanning && 'cursor-grab',
          )}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onMouseLeave={handleCanvasMouseUp}
          onWheel={handleCanvasWheel}
        >
          {/* Dot grid background */}
          <div
            className="absolute inset-0 pointer-events-none"
            data-canvas="bg"
            style={{
              backgroundImage:
                'radial-gradient(circle, hsl(var(--muted-foreground) / 0.15) 1px, transparent 1px)',
              backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
              backgroundPosition: `${canvasOffset.x % (20 * zoom)}px ${canvasOffset.y % (20 * zoom)}px`,
            }}
          />

          {/* Relationship SVG lines */}
          <RelationshipLines
            entities={entities}
            existingModels={existingModels}
            canvasOffset={canvasOffset}
            zoom={zoom}
          />

          {/* Entities container */}
          <div
            className="absolute inset-0"
            style={{
              transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {entities.map(renderEntityCard)}
          </div>

          {/* Empty state */}
          {entities.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center space-y-3 max-w-md">
                <Database className="h-12 w-12 text-muted-foreground/20 mx-auto" />
                <h3 className="text-base font-medium text-muted-foreground">
                  Start designing your schema
                </h3>
                <p className="text-sm text-muted-foreground/70">
                  Add entities from the left panel, define their fields, and connect them
                  with relationships. When ready, deploy to create real database models.
                </p>
                <Button
                  className="pointer-events-auto"
                  variant="outline"
                  onClick={() => {
                    setNewEntityName('')
                    setShowNewEntityDialog(true)
                  }}
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Create your first entity
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel — Field Editor */}
      {selectedField && selectedEntity && (
        <div className="w-[280px] shrink-0 border-l border-border bg-card">
          <FieldEditorPanel
            field={selectedField}
            entityName={selectedEntity.name}
            existingModels={existingModels}
            localEntities={entities}
            onChange={(updates) => updateField(selectedEntity.id, selectedField.id, updates)}
            onClose={() => setSelectedFieldId(null)}
          />
        </div>
      )}

      {/* Right Panel — Entity Editor (when no field selected but entity selected) */}
      {selectedEntity && !selectedField && (
        <div className="w-[280px] shrink-0 border-l border-border bg-card flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2 min-w-0">
              <Database className="h-4 w-4 text-primary shrink-0" />
              <h3 className="text-sm font-semibold truncate">Entity Settings</h3>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => setSelectedEntityId(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-4 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Name</Label>
                <Input
                  value={selectedEntity.name}
                  onChange={(e) => renameEntity(selectedEntity.id, e.target.value)}
                  className="h-8 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Table Name</Label>
                <Input
                  value={selectedEntity.tableName}
                  onChange={(e) => {
                    let val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                    if (!val.startsWith('mkr_')) val = `mkr_${val.replace(/^mkr_?/, '')}`
                    updateEntity(selectedEntity.id, { tableName: val })
                  }}
                  className="h-8 text-sm font-mono"
                />
                <p className="text-[10px] text-muted-foreground">Must start with mkr_ prefix</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Class Name</Label>
                <Input
                  value={selectedEntity.className}
                  onChange={(e) => updateEntity(selectedEntity.id, { className: e.target.value })}
                  className="h-8 text-sm font-mono"
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    Fields ({selectedEntity.fields.length})
                  </Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs"
                    onClick={() => addField(selectedEntity.id)}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add
                  </Button>
                </div>
                <div className="space-y-0.5">
                  {selectedEntity.fields.map((field) => {
                    const Icon = fieldTypeIcon(field.type)
                    return (
                      <button
                        key={field.id}
                        className={cn(
                          'w-full flex items-center gap-2 px-2 py-1 text-left rounded text-xs transition-colors',
                          'hover:bg-accent/60',
                        )}
                        onClick={() => setSelectedFieldId(field.id)}
                      >
                        <Icon className={cn('h-3 w-3 shrink-0', FIELD_TYPE_COLORS[fieldTypeGroup(field.type)])} />
                        <span className="truncate flex-1">{field.name || 'unnamed'}</span>
                        <span className="text-[10px] text-muted-foreground">{field.type}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <Separator />

              {/* Validation errors for this entity */}
              {validationErrors.filter(
                (e) => e.startsWith(selectedEntity.name + ':') || e.startsWith(selectedEntity.name + '.'),
              ).length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    Issues
                  </Label>
                  <div className="space-y-1">
                    {validationErrors
                      .filter((e) => e.startsWith(selectedEntity.name + ':') || e.startsWith(selectedEntity.name + '.'))
                      .map((err, i) => (
                        <p key={i} className="text-[10px] text-destructive">{err}</p>
                      ))}
                  </div>
                </div>
              )}

              <div className="pt-2">
                <Button
                  variant="destructive"
                  size="sm"
                  className="w-full h-8 text-xs"
                  onClick={() => deleteEntity(selectedEntity.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Delete Entity
                </Button>
              </div>
            </div>
          </ScrollArea>
        </div>
      )}

      {/* ── Dialogs ── */}

      {/* New Entity Dialog */}
      <Dialog open={showNewEntityDialog} onOpenChange={setShowNewEntityDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>New Entity</DialogTitle>
            <DialogDescription>
              Enter a name for the new database entity. The table name will be auto-generated with mkr_ prefix.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Entity Name</Label>
              <Input
                value={newEntityName}
                onChange={(e) => setNewEntityName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newEntityName.trim()) {
                    addEntity(newEntityName.trim())
                    setShowNewEntityDialog(false)
                  }
                }}
                placeholder="e.g. Customer, Product, Invoice"
                className="h-9"
                autoFocus
              />
            </div>
            {newEntityName.trim() && (
              <div className="text-xs text-muted-foreground space-y-0.5">
                <p>Table: <code className="text-primary">{toTableName(newEntityName.trim())}</code></p>
                <p>Class: <code className="text-primary">Mkr{toPascalCase(newEntityName.trim())}</code></p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewEntityDialog(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newEntityName.trim()}
              onClick={() => {
                addEntity(newEntityName.trim())
                setShowNewEntityDialog(false)
              }}
            >
              <Plus className="h-4 w-4 mr-1" />
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Import Schema</DialogTitle>
            <DialogDescription>
              Paste a JSON schema or upload a .json file to import entities.
              This will replace all current entities.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <textarea
              value={importJson}
              onChange={(e) => { setImportJson(e.target.value); setImportError('') }}
              placeholder='{"version": 1, "entities": [...]}'
              className={cn(
                'w-full h-48 rounded-md border bg-transparent px-3 py-2 text-sm font-mono',
                'border-input shadow-xs focus:outline-none focus:shadow-focus focus:border-ring',
                'placeholder:text-muted-foreground/60 resize-none',
                importError && 'border-destructive focus:border-destructive',
              )}
            />
            {importError && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                {importError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Or</span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3 w-3 mr-1" />
                Upload File
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowImportDialog(false)}>
              Cancel
            </Button>
            <Button
              disabled={!importJson.trim()}
              onClick={() => importSchema(importJson)}
            >
              <Download className="h-4 w-4 mr-1" />
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deploy Results Dialog */}
      <Dialog open={showDeployDialog} onOpenChange={setShowDeployDialog}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Deploy Results</DialogTitle>
            <DialogDescription>
              {deployResults.filter((r) => r.status === 'success').length} of{' '}
              {deployResults.length} model(s) deployed successfully.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2 max-h-[300px] overflow-y-auto">
            {deployResults.map((result) => {
              const entity = entities.find((e) => e.id === result.entityId)
              return (
                <div
                  key={result.entityId}
                  className={cn(
                    'flex items-start gap-2 px-3 py-2 rounded-md border text-sm',
                    result.status === 'success'
                      ? 'bg-success/5 border-success/20'
                      : 'bg-destructive/5 border-destructive/20',
                  )}
                >
                  {result.status === 'success' ? (
                    <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-xs">{entity?.name || 'Unknown'}</p>
                    <p className="text-xs text-muted-foreground">{result.message}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button onClick={() => setShowDeployDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default SchemaBuilder
