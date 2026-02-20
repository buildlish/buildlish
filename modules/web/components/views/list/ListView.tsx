import React, { useState, useEffect } from 'react'
import {
  StringField,
  EmailField,
  PasswordField,
  BooleanField,
  SelectionField,
  TextField,
  NumberField,
  DateField,
  Many2OneField,
  PhoneField,
  UrlField,
  ColorField,
  SlugField,
  HtmlField,
  TimeField,
  MoneyField,
  JsonField,
  FileField,
  UuidField,
  One2ManyField,
} from '../fields'
import { ActionButtons } from '../shared/ActionButtons'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { DataPagination } from '@/components/ui/data-pagination'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Plus, Search, Trash2, Download, Upload, FileText, FileSpreadsheet, FileDown, Loader2 } from 'lucide-react'
import { saveAs } from 'file-saver'
import { modelToEndpoint } from '@/lib/utils'
import { ImportView } from '../import/ImportView'

import { toast } from 'sonner'
import { useRecordActions } from '@/hooks/useRecordActions'
import { RecordActions } from '../shared/RecordActions'
import { ActionToolbar } from '../shared/ActionToolbar'
import type { ToolbarAction } from '../shared/ActionToolbar'
import { useTranslation } from '@/lib/i18n'

interface ListViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => void
}

export const ListView: React.FC<ListViewProps> = ({ definition, token, onNavigate }) => {
  const { t } = useTranslation()
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(definition.limit || 20)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFilter, setSelectedFilter] = useState(() => {
    const defaultFilter = definition.filters?.find((f: any) => f.default)
    return defaultFilter?.id || 'all'
  })
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [formDefinition, setFormDefinition] = useState<any>(null)
  const [editingRecord, setEditingRecord] = useState<any>(null)
  const [showEditForm, setShowEditForm] = useState(false)
  const [selectedRecords, setSelectedRecords] = useState<string[]>([])
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)
  const [recordToDelete, setRecordToDelete] = useState<any>(null)
  const [formState, setFormState] = useState<Record<string, any>>({})
  const [exporting, setExporting] = useState(false)
  const [showImport, setShowImport] = useState(false)

  // Fetch bound actions from Action model (DB-driven)
  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'list', token, () => fetchData()
  )

  // Debounced search: trigger fetchData 300ms after user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (page === 1) {
        fetchData()
      } else {
        setPage(1) // Reset to page 1 on search, which triggers fetchData via next effect
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  useEffect(() => {
    fetchData()
  }, [page, pageSize, selectedFilter])

  const handleEdit = async (record: any) => {
    try {
      const response = await fetch(`/api/views/${definition.model}/form`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (response.ok) {
        const result = await response.json()
        setFormDefinition(result.data)
      } else {
        setFormDefinition(definition)
      }
      setEditingRecord(record)
      setFormState({ ...record })
      setShowEditForm(true)
    } catch (error) {
      console.error('Failed to fetch form view:', error)
      setFormDefinition(definition)
      setEditingRecord(record)
      setFormState({ ...record })
      setShowEditForm(true)
    }
  }

  const handleDelete = async (record: any) => {
    setRecordToDelete(record)
    setShowDeleteConfirm(true)
  }

  const confirmDelete = async () => {
    if (!recordToDelete) return
    try {
      const response = await fetch(`/api/data/${definition.model}/${recordToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (response.ok) {
        toast.success(t('base.msg.record_deleted'))
        fetchData()
        setShowDeleteConfirm(false)
        setRecordToDelete(null)
      } else {
        toast.error(t('base.msg.delete_failed'))
      }
    } catch (error) {
      console.error('Error deleting record:', error)
      toast.error(t('base.msg.delete_failed'))
    }
  }

  const handleDuplicate = async (record: any) => {
    const newRecord = { ...record }
    delete newRecord.id
    delete newRecord.created_at
    delete newRecord.updated_at
    delete newRecord.createdAt
    delete newRecord.updatedAt
    try {
      const response = await fetch(`/api/data/${definition.model}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newRecord),
      })
      if (response.ok) {
        toast.success(t('base.msg.record_duplicated'))
        fetchData()
      } else {
        toast.error(t('base.msg.duplicate_failed'))
      }
    } catch (error) {
      console.error('Error duplicating record:', error)
      toast.error(t('base.msg.duplicate_failed'))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return
    for (const id of selectedRecords) {
      try {
        await fetch(`/api/data/${definition.model}/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        })
      } catch (error) {
        console.error(`Error deleting record ${id}:`, error)
      }
    }
    toast.success(t('base.msg.records_deleted', { count: String(selectedRecords.length) }))
    setSelectedRecords([])
    fetchData()
  }

  const fetchFormView = async () => {
    try {
      const response = await fetch(`/api/views/${definition.model}/form`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (response.ok) {
        const result = await response.json()
        setFormDefinition(result.data)
      } else {
        setFormDefinition(definition)
      }
      setFormState({})
      setShowCreateForm(true)
    } catch (error) {
      console.error('Failed to fetch form view:', error)
      setFormDefinition(definition)
      setFormState({})
      setShowCreateForm(true)
    }
  }

  const fetchData = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
      })

      // Text search
      if (searchTerm.trim()) {
        params.set('search', searchTerm.trim())
      }

      // Domain filter from selected filter button
      if (selectedFilter && selectedFilter !== 'all') {
        const filter = definition.filters?.find((f: any) => f.id === selectedFilter)
        if (filter?.domain) {
          params.set('domain', JSON.stringify(filter.domain))
        }
      }

      const response = await fetch(
        `/api/data/${definition.model}?${params.toString()}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      )
      if (response.ok) {
        const result = await response.json()
        setData(result.data || [])
        setTotal(result.meta?.total || 0)
        setTotalPages(result.meta?.pages || 1)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchData()
  }

  const handleExport = async (format: 'pdf' | 'xlsx' | 'csv') => {
    setExporting(true)
    try {
      const fields = Object.entries(definition.fields || {}).map(([field, def]: [string, any]) => ({
        field,
        label: def.string || field,
        format: def.type === 'integer' || def.type === 'decimal' || def.type === 'float' ? 'number' : 'string',
      }))

      const filters: Record<string, any> = {}
      if (searchTerm.trim()) {
        filters.search = searchTerm.trim()
      }
      if (selectedFilter && selectedFilter !== 'all') {
        const filter = definition.filters?.find((f: any) => f.id === selectedFilter)
        if (filter?.domain) {
          filters.domain = filter.domain
        }
      }

      const modelName = modelToEndpoint(definition.model || '')
      const response = await fetch(
        `/api/v1/${modelName}/export`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields,
            filters,
            format,
            ids: selectedRecords.length > 0 ? selectedRecords : undefined,
          }),
        }
      )

      if (!response.ok) throw new Error(`Export failed: ${response.statusText}`)

      const blob = await response.blob()
      const ext = format === 'xlsx' ? 'xlsx' : format === 'csv' ? 'csv' : 'pdf'
      const filename = `${definition.name || 'export'}_${new Date().toISOString().split('T')[0]}.${ext}`
      saveAs(blob, filename)
      toast.success(`${format.toUpperCase()} exported`)
    } catch (error: any) {
      toast.error(error.message || 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  const renderFieldValue = (item: any, fieldName: string, fieldDef: any) => {
    const value = fieldName.includes('.')
      ? fieldName.split('.').reduce((obj: any, key: string) => obj?.[key], item)
      : item[fieldName]

    if (value === null || value === undefined) return '-'

    switch (fieldDef.type) {
      case 'datetime':
        return new Date(value).toLocaleString()
      case 'date':
        return new Date(value).toLocaleDateString()
      case 'boolean':
        return value ? '✓' : '✗'
      case 'selection':
        if (fieldDef.widget === 'badge') {
          const option = fieldDef.selection?.find((s: any[]) => s[0] === value)
          return (
            <Badge variant={getBadgeVariant(value)}>
              {option?.[1] || value}
            </Badge>
          )
        }
        return fieldDef.selection?.find((s: any[]) => s[0] === value)?.[1] || value
      default:
        return value
    }
  }

  const getBadgeVariant = (status: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
    switch (status) {
      case 'active':
      case 'approved':
      case 'done':
      case 'installed':
        return 'default'
      case 'inactive':
      case 'draft':
      case 'available':
        return 'secondary'
      case 'suspended':
      case 'blocked':
      case 'cancelled':
      case 'rejected':
      case 'disabled':
        return 'destructive'
      case 'updating':
        return 'outline'
      default:
        return 'outline'
    }
  }

  const handleFormSubmit = async (e: React.FormEvent, isEdit: boolean) => {
    e.preventDefault()
    const submitData: any = {}

    Object.entries(formDefinition.fields).forEach(([fieldName, fieldDef]: [string, any]) => {
      if (['id', 'created_at', 'updated_at', 'createdAt', 'updatedAt', 'created_by', 'updated_by', 'deleted_at', 'tenant_id'].includes(fieldName)) return
      const value = formState[fieldName]
      if (value !== undefined && value !== null && value !== '') {
        submitData[fieldName] = value
      } else if (fieldDef.type === 'boolean') {
        submitData[fieldName] = !!value
      }
    })

    try {
      const url = isEdit
        ? `/api/data/${definition.model}/${editingRecord.id}`
        : `/api/data/${definition.model}`
      const response = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      })

      if (response.ok) {
        toast.success(isEdit ? t('base.msg.record_updated') : t('base.msg.record_created'))
        if (isEdit) {
          setShowEditForm(false)
          setEditingRecord(null)
        } else {
          setShowCreateForm(false)
        }
        fetchData()
      } else {
        const error = await response.json()
        toast.error(error.error || (isEdit ? t('base.msg.update_failed') : t('base.msg.create_failed')))
      }
    } catch (error) {
      console.error(`Error ${isEdit ? 'updating' : 'creating'} record:`, error)
      toast.error(isEdit ? t('base.msg.update_failed') : t('base.msg.create_failed'))
    }
  }

  const handleFieldChange = (fieldName: string, value: any) => {
    setFormState(prev => ({ ...prev, [fieldName]: value }))
  }

  const SYSTEM_FIELDS = ['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId']

  const renderSingleField = (fieldName: string) => {
    const fieldDef = formDefinition?.fields?.[fieldName]
    if (!fieldDef) return null
    if (SYSTEM_FIELDS.includes(fieldName)) return null

    const fieldProps = {
      name: fieldName,
      label: fieldDef.string || fieldName,
      required: fieldDef.required,
      value: formState[fieldName],
      onChange: (val: any) => handleFieldChange(fieldName, val),
    }

    switch (fieldDef.type) {
      case 'char': case 'string': case 'varchar':
        return <StringField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} maxLength={fieldDef.length} />
      case 'text':
        return <TextField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />
      case 'html':
        return <HtmlField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />
      case 'integer': case 'smallint': case 'serial': case 'number':
        return <NumberField key={fieldName} {...fieldProps} type="integer" placeholder={fieldDef.placeholder} />
      case 'float': case 'double': case 'real':
        return <NumberField key={fieldName} {...fieldProps} type="float" placeholder={fieldDef.placeholder} />
      case 'decimal': case 'numeric':
        return <NumberField key={fieldName} {...fieldProps} type="float" step={fieldDef.step || Math.pow(10, -(fieldDef.scale || 2))} placeholder={fieldDef.placeholder} />
      case 'bigint': case 'bigserial':
        return <NumberField key={fieldName} {...fieldProps} type="integer" placeholder={fieldDef.placeholder} />
      case 'money':
        return <MoneyField key={fieldName} {...fieldProps} currency={fieldDef.currency} />
      case 'boolean':
        return <BooleanField key={fieldName} {...fieldProps} value={!!formState[fieldName]} />
      case 'date':
        return <DateField key={fieldName} {...fieldProps} />
      case 'datetime': case 'timestamp': case 'timestamptz':
        return <DateField key={fieldName} {...fieldProps} includeTime />
      case 'time':
        return <TimeField key={fieldName} {...fieldProps} />
      case 'selection': case 'enum':
        return <SelectionField key={fieldName} {...fieldProps} options={fieldDef.selection || (fieldDef.enum || []).map((v: string) => [v, v])} placeholder={fieldDef.placeholder} />
      case 'many2one': case 'relation':
        return <Many2OneField key={fieldName} {...fieldProps} relation={fieldDef.relation || fieldDef.reference?.table} token={token} placeholder={fieldDef.placeholder} />
      case 'email':
        return <EmailField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'phone':
        return <PhoneField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'password':
        return <PasswordField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'url':
        return <UrlField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'slug':
        return <SlugField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
      case 'color':
        return <ColorField key={fieldName} {...fieldProps} />
      case 'uuid':
        return <UuidField key={fieldName} name={fieldName} label={fieldDef.string || fieldName} value={formState[fieldName]} />
      case 'json': case 'jsonb':
        return <JsonField key={fieldName} {...fieldProps} rows={fieldDef.rows} />
      case 'bytea': case 'blob': case 'binary':
        return <FileField key={fieldName} {...fieldProps} accept={fieldDef.accept} />
      case 'inet': case 'cidr': case 'macaddr': case 'interval':
        return <StringField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder || fieldDef.type.toUpperCase()} />
      case 'xml':
        return <TextField key={fieldName} {...fieldProps} rows={fieldDef.rows || 6} />
      case 'point': case 'line': case 'polygon': case 'array':
        return <JsonField key={fieldName} {...fieldProps} rows={fieldDef.rows || 3} />
      case 'one2many':
        return (
          <One2ManyField
            key={fieldName}
            {...fieldProps}
            columns={fieldDef.columns}
            relation={fieldDef.relation}
            foreignKey={fieldDef.foreignKey}
            parentId={editingRecord?.id}
            token={token}
            compute={fieldDef.compute}
            totals={fieldDef.totals}
            onTotalsChange={fieldDef.totals ? (totals) => {
              setFormState(prev => ({ ...prev, ...totals }))
            } : undefined}
          />
        )
      default:
        return <StringField key={fieldName} {...fieldProps} placeholder={fieldDef.placeholder} />
    }
  }

  const renderGroup = (group: any, index: number) => {
    const cols = group.columns || 2
    return (
      <div key={group.string || `group-${index}`}>
        {group.string && (
          <>
            <h3 className="text-sm font-medium text-muted-foreground mb-3">{group.string}</h3>
            <Separator className="mb-4" />
          </>
        )}
        <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-4 mb-4`}>
          {group.fields.map((fieldName: string) => renderSingleField(fieldName))}
        </div>
      </div>
    )
  }

  const renderFormFields = () => {
    if (!formDefinition) return null

    const layout = formDefinition.layout
    if (layout) {
      const headerGroups = layout.header || []
      const tabs = layout.tabs || []
      const footerGroups = layout.footer || []

      return (
        <div className="space-y-4 max-h-[60vh] overflow-y-auto px-1">
          {headerGroups.length > 0 && headerGroups.map((g: any, i: number) => renderGroup(g, i))}
          {tabs.length > 0 && (
            <Tabs defaultValue={tabs[0]?.name ?? ''} className="w-full">
              <TabsList className="mb-4">
                {tabs.map((tab: any) => (
                  <TabsTrigger key={tab.name} value={tab.name}>{tab.name}</TabsTrigger>
                ))}
              </TabsList>
              {tabs.map((tab: any) => (
                <TabsContent key={tab.name} value={tab.name}>
                  {tab.groups.map((g: any, i: number) => renderGroup(g, i))}
                </TabsContent>
              ))}
            </Tabs>
          )}
          {footerGroups.length > 0 && footerGroups.map((g: any, i: number) => renderGroup(g, i))}
        </div>
      )
    }

    // Fallback: flat field list (no layout defined)
    return (
      <div className="space-y-4 max-h-[60vh] overflow-y-auto px-1">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(formDefinition.fields)
            .filter((fn) => !SYSTEM_FIELDS.includes(fn))
            .map((fn) => renderSingleField(fn))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Filters, Actions, Pagination */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {definition.search !== false && (
            <form onSubmit={handleSearch} className="relative flex-1 max-w-sm">
              <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`${t('base.action.search')}...`}
                className="ps-9"
              />
            </form>
          )}
          {definition.filters && definition.filters.length > 0 && (
            <div className="flex gap-1 flex-wrap">
              <Button
                variant={selectedFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedFilter('all')}
              >
                {t('base.action.all')}
              </Button>
              {definition.filters.map((filter: any) => (
                <Button
                  key={filter.id}
                  variant={selectedFilter === filter.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedFilter(filter.id)}
                >
                  {filter.name}
                </Button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {selectedRecords.length > 0 && (
            <>
              <span className="text-sm text-muted-foreground">
                {t('base.msg.selected', { count: String(selectedRecords.length) })}
              </span>
              <Button variant="destructive" size="sm" onClick={() => setShowBulkDeleteConfirm(true)}>
                <Trash2 className="h-4 w-4" />
                {t('base.action.delete')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSelectedRecords([])}>
                {t('base.action.clear')}
              </Button>
            </>
          )}
          {/* View-defined toolbar actions */}
          {(definition.toolbar?.actions || definition.actions) && (
            <ActionToolbar
              actions={definition.toolbar?.actions || definition.actions}
              onAction={(action: ToolbarAction) => {
                if (action.type === 'object' && action.method) {
                  const modelName = modelToEndpoint(definition.model || '')
                  fetch(`/api/v1/${modelName}/action/${action.method}`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids: selectedRecords }),
                  })
                    .then((r) => r.json())
                    .then(() => fetchData())
                    .catch(() => {})
                }
              }}
            />
          )}
          {definition.import !== false && (
            <Button variant="outline" size="sm" onClick={() => setShowImport(true)}>
              <Upload className="h-4 w-4" />
              {t('base.action.import') || 'Import'}
            </Button>
          )}
          {definition.export !== false && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={exporting}>
                  {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {t('base.action.export') || 'Export'}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport('pdf')}>
                  <FileText className="h-4 w-4 me-2" /> PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('xlsx')}>
                  <FileSpreadsheet className="h-4 w-4 me-2" /> Excel
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('csv')}>
                  <FileDown className="h-4 w-4 me-2" /> CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {definition.create && (
            <Button onClick={() => onNavigate ? onNavigate('form', undefined, 'create') : fetchFormView()}>
              <Plus className="h-4 w-4" />
              {t('base.action.create')}
            </Button>
          )}
          <DataPagination
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={selectedRecords.length === data.length && data.length > 0}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setSelectedRecords(data.map(item => item.id))
                    } else {
                      setSelectedRecords([])
                    }
                  }}
                />
              </TableHead>
              {Object.entries(definition.fields).map(([fieldName, fieldDef]: [string, any]) => (
                <TableHead key={fieldName}>{fieldDef.string}</TableHead>
              ))}
              {(definition.edit || definition.delete || boundActions.length > 0) && (
                <TableHead className="text-end">{t('base.view.actions')}</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                  {Object.keys(definition.fields).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>
                  ))}
                  {(definition.edit || definition.delete || boundActions.length > 0) && (
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  )}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={Object.keys(definition.fields).length + 2}
                  className="h-24 text-center text-muted-foreground"
                >
                  {t('base.msg.no_data')}
                </TableCell>
              </TableRow>
            ) : (
              data.map((item: any) => (
                <TableRow
                  key={item.id}
                  data-state={selectedRecords.includes(item.id) ? 'selected' : undefined}
                  className={onNavigate ? 'cursor-pointer hover:bg-muted/50' : ''}
                  onClick={() => onNavigate?.('form', item.id, 'view')}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedRecords.includes(item.id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedRecords([...selectedRecords, item.id])
                        } else {
                          setSelectedRecords(selectedRecords.filter(id => id !== item.id))
                        }
                      }}
                    />
                  </TableCell>
                  {Object.entries(definition.fields).map(([fieldName, fieldDef]: [string, any]) => (
                    <TableCell key={fieldName}>
                      {renderFieldValue(item, fieldName, fieldDef)}
                    </TableCell>
                  ))}
                  {(definition.edit || definition.delete || boundActions.length > 0) && (
                    <TableCell>
                      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <RecordActions
                          record={item}
                          actions={boundActions}
                          onExecute={executeAction}
                          isLoading={isActionLoading}
                        />
                        {(definition.edit || definition.delete) && (
                          <ActionButtons
                            record={item}
                            onOpen={onNavigate ? (record) => onNavigate('form', record.id, 'view') : undefined}
                            onEdit={handleEdit}
                            onDelete={handleDelete}
                            onDuplicate={handleDuplicate}
                            showOpen={!!onNavigate}
                            showEdit={definition.edit !== false}
                            showDelete={definition.delete !== false}
                            showDuplicate={true}
                          />
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create Form Dialog */}
      <Dialog open={showCreateForm} onOpenChange={setShowCreateForm}>
        <DialogContent
          className={formDefinition?.layout ? 'sm:max-w-3xl' : 'sm:max-w-2xl'}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{t('base.dialog.create_new', { name: formDefinition?.name?.replace(/s$/, '') || '' })}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleFormSubmit(e, false)}>
            {renderFormFields()}
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                {t('base.action.cancel')}
              </Button>
              <Button type="submit">{t('base.action.create')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Form Dialog */}
      <Dialog open={showEditForm} onOpenChange={(open) => {
        setShowEditForm(open)
        if (!open) setEditingRecord(null)
      }}>
        <DialogContent
          className={formDefinition?.layout ? 'sm:max-w-3xl' : 'sm:max-w-2xl'}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{t('base.dialog.edit', { name: formDefinition?.name?.replace(/s$/, '') || '' })}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleFormSubmit(e, true)}>
            {renderFormFields()}
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => {
                setShowEditForm(false)
                setEditingRecord(null)
              }}>
                {t('base.action.cancel')}
              </Button>
              <Button type="submit">{t('base.action.update')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('base.dialog.delete_title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.msg.confirm_delete')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setShowDeleteConfirm(false)
              setRecordToDelete(null)
            }}>
              {t('base.action.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('base.action.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Delete Confirmation */}
      <AlertDialog open={showBulkDeleteConfirm} onOpenChange={setShowBulkDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('base.dialog.delete_bulk_title', { count: String(selectedRecords.length) })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.msg.confirm_bulk_delete', { count: String(selectedRecords.length) })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('base.action.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                handleBulkDelete()
                setShowBulkDeleteConfirm(false)
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('base.action.delete_all')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Import Sheet */}
      <Sheet open={showImport} onOpenChange={setShowImport}>
        <SheetContent side="right" className="w-[600px] sm:w-[700px] sm:max-w-[700px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t('base.action.import') || 'Import'} — {definition.name}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ImportView
              model={definition.model}
              token={token}
              onComplete={() => fetchData()}
              onClose={() => setShowImport(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
