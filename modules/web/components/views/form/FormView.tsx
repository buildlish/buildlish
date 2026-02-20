import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import { ArrowLeft, Pencil, Save, X } from 'lucide-react'
import { saveAs } from 'file-saver'
import { modelToEndpoint } from '@/lib/utils'
import { useNavigationStore } from '@/stores/navigation'
import { useRecordActions } from '@/hooks/useRecordActions'
import { ActionToolbar } from '../shared/ActionToolbar'
import type { ToolbarAction } from '../shared/ActionToolbar'
import { PrintTemplateDialog } from '../shared/PrintTemplateDialog'
import type { PrintTemplate } from '../shared/PrintTemplateDialog'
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
  PageBuilderField,
  One2ManyField,
  RatingField,
  Many2ManyField,
} from '../fields'
import type { GroupDefinition, LayoutDefinition } from '@/types/view.types'
import { ChatterWidget } from '../shared/ChatterWidget'
import { getWidget } from '@/lib/widgetRegistry'
import { useTranslation } from '@/lib/i18n'

interface FormViewProps {
  definition: any
  token: string
  recordId?: string
  mode?: 'create' | 'edit' | 'view'
  onBack?: () => void
}

const SYSTEM_FIELDS = ['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId']

/**
 * Auto-generates a layout from a flat fields object.
 * Groups fields by type category into logical sections.
 */
function autoLayout(fields: Record<string, any>): LayoutDefinition {
  const fieldNames = Object.keys(fields).filter(f => !SYSTEM_FIELDS.includes(f))

  const primary: string[] = []
  const relations: string[] = []
  const details: string[] = []
  const meta: string[] = []

  for (const name of fieldNames) {
    const def = fields[name]
    const type = def.type

    if (type === 'many2one' || type === 'relation') {
      relations.push(name)
    } else if (['text', 'html', 'json', 'jsonb', 'xml'].includes(type)) {
      details.push(name)
    } else if (['boolean', 'color', 'uuid'].includes(type)) {
      meta.push(name)
    } else {
      primary.push(name)
    }
  }

  const groups: GroupDefinition[] = []

  if (primary.length > 0) {
    groups.push({ string: 'General', columns: 2, fields: primary })
  }
  if (relations.length > 0) {
    groups.push({ string: 'Relations', columns: 2, fields: relations })
  }
  if (details.length > 0) {
    groups.push({ string: 'Details', columns: 1, fields: details })
  }
  if (meta.length > 0) {
    groups.push({ string: 'Other', columns: 2, fields: meta })
  }

  return { header: groups }
}

/**
 * Derives a display name for the record (like Odoo's _rec_name).
 * Priority: rec_name field from definition > common name fields > first string field in view.
 */
function getRecordDisplayName(rec: any, definition: any): string | undefined {
  if (!rec) return undefined

  // 1. If the view definition specifies rec_name, use it
  if (definition.rec_name && rec[definition.rec_name]) {
    return String(rec[definition.rec_name])
  }

  // 2. Common display name fields (most-to-least specific)
  const candidates = ['name', 'displayName', 'display_name', 'displayname', 'title', 'label', 'subject', 'username', 'login', 'email', 'code', 'slug']
  for (const key of candidates) {
    if (rec[key] && typeof rec[key] === 'string') return rec[key]
  }

  // 3. Fall back to first string field from the view definition
  if (definition.fields) {
    for (const fieldName of Object.keys(definition.fields)) {
      if (SYSTEM_FIELDS.includes(fieldName)) continue
      const val = rec[fieldName]
      if (val && typeof val === 'string' && val.length <= 100) return val
    }
  }

  return undefined
}

export const FormView: React.FC<FormViewProps> = ({ definition, token, recordId, mode: initialMode, onBack }) => {
  const [formData, setFormData] = useState<any>({})
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<any>({})
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode || (recordId ? 'view' : 'create'))
  const setRecordName = useNavigationStore((s) => s.setRecordName)
  const { t } = useTranslation()

  // Print template picker state
  const [printTemplates, setPrintTemplates] = useState<PrintTemplate[]>([])
  const [showPrintPicker, setShowPrintPicker] = useState(false)

  // Fetch bound actions from Action model (DB-driven)
  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'form', token, () => fetchRecord()
  )

  useEffect(() => {
    if (recordId) {
      fetchRecord()
    }
  }, [recordId])

  const fetchRecord = async () => {
    try {
      setLoading(true)
      const response = await fetch(
        `/api/data/${definition.model}/${recordId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      if (response.ok) {
        const result = await response.json()
        setFormData(result.data)
        // Set breadcrumb display name (like Odoo's _rec_name)
        const rec = result.data
        setRecordName(getRecordDisplayName(rec, definition))
      }
    } catch (error) {
      console.error('Error fetching record:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (fieldName: string, value: any) => {
    setFormData({ ...formData, [fieldName]: value })
    setErrors({ ...errors, [fieldName]: null })
  }

  // Identify one2many fields from the definition
  const getOne2ManyFields = (): Record<string, any> => {
    const o2mFields: Record<string, any> = {}
    if (!definition.fields) return o2mFields
    for (const [name, def] of Object.entries(definition.fields) as [string, any][]) {
      if (def.type === 'one2many') o2mFields[name] = def
    }
    return o2mFields
  }

  // Save one2many lines: create new, update existing, delete removed
  const saveOne2ManyLines = async (
    parentId: string,
    fieldName: string,
    fieldDef: any,
  ) => {
    const relation = fieldDef.relation
    const foreignKey = fieldDef.foreignKey
    if (!relation || !foreignKey) return

    const endpoint = modelToEndpoint(relation)
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    }

    const currentLines: any[] = formData[fieldName] || []

    // Fetch existing lines from DB
    let existingLines: any[] = []
    try {
      const domain = JSON.stringify([[foreignKey, '=', parentId]])
      const res = await fetch(
        `/api/data/${endpoint}?domain=${encodeURIComponent(domain)}&limit=200`,
        { headers }
      )
      if (res.ok) {
        const result = await res.json()
        existingLines = result.data || []
      }
    } catch {}

    const existingIds = new Set(existingLines.map((l: any) => l.id))
    const currentIds = new Set(currentLines.filter((l: any) => l.id).map((l: any) => l.id))

    // Delete lines that were removed
    for (const existing of existingLines) {
      if (!currentIds.has(existing.id)) {
        try {
          await fetch(`/api/data/${endpoint}/${existing.id}`, {
            method: 'DELETE',
            headers,
          })
        } catch {}
      }
    }

    // Determine which fields to strip: temporary keys, timestamps, and computed fields from view def
    const computedFields = fieldDef.compute ? Object.keys(fieldDef.compute) : []
    const stripFields = new Set(['_id', 'id', 'created_at', 'updated_at', 'createdAt', 'updatedAt', ...computedFields])

    // Create or update lines
    for (const line of currentLines) {
      const lineData: any = {}
      for (const [key, val] of Object.entries(line)) {
        if (!stripFields.has(key)) lineData[key] = val
      }
      lineData[foreignKey] = parentId

      try {
        if (line.id && existingIds.has(line.id)) {
          // Update existing line
          await fetch(`/api/data/${endpoint}/${line.id}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify(lineData),
          })
        } else {
          // Create new line
          await fetch(`/api/data/${endpoint}`, {
            method: 'POST',
            headers,
            body: JSON.stringify(lineData),
          })
        }
      } catch (err) {
        console.error('Failed to save line:', err)
      }
    }
  }

  const printWithTemplate = async (templateId?: string) => {
    if (!recordId) return
    try {
      const modelName = modelToEndpoint(definition.model || '')
      const response = await fetch(
        `/api/v1/${modelName}/print/${recordId}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(templateId ? { templateId } : {}),
        }
      )
      if (!response.ok) throw new Error('Print failed')
      const blob = await response.blob()
      saveAs(blob, `${definition.name || 'document'}_${recordId}.pdf`)
      toast.success(t('base.msg.exported') || 'PDF exported')
    } catch (error: any) {
      toast.error(error.message || 'Print failed')
    }
  }

  const handlePrint = async () => {
    if (!recordId) return
    try {
      const modelName = modelToEndpoint(definition.model || '')
      const res = await fetch(`/api/v1/${modelName}/print-templates`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        // Fallback: print with default template
        return printWithTemplate()
      }
      const { data } = await res.json()
      if (!data || data.length <= 1) {
        // Single or no template — print directly
        return printWithTemplate(data?.[0]?.id)
      }
      // Multiple templates — show picker
      setPrintTemplates(data)
      setShowPrintPicker(true)
    } catch {
      // Fallback
      printWithTemplate()
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      setLoading(true)
      const o2mFields = getOne2ManyFields()

      // Separate parent data from one2many data, strip virtual __translations keys
      const parentData: any = {}
      for (const [key, value] of Object.entries(formData)) {
        if (o2mFields[key]) continue
        if (key.endsWith('__translations')) continue
        parentData[key] = value
      }

      // 1. Save parent record
      const url = recordId
        ? `/api/data/${definition.model}/${recordId}`
        : `/api/data/${definition.model}`

      const response = await fetch(url, {
        method: recordId ? 'PUT' : 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(parentData),
      })

      if (!response.ok) {
        toast.error(t('base.msg.save_failed'))
        return
      }

      const result = await response.json()
      const savedId = result.data?.id || recordId

      // 2. Save one2many lines
      for (const [fieldName, fieldDef] of Object.entries(o2mFields)) {
        await saveOne2ManyLines(savedId, fieldName, fieldDef)
      }

      // 3. Refresh parent to get backend-computed totals
      if (savedId) {
        try {
          const refreshRes = await fetch(
            `/api/data/${definition.model}/${savedId}`,
            {
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
            }
          )
          if (refreshRes.ok) {
            const refreshResult = await refreshRes.json()
            setFormData(refreshResult.data)
          }
        } catch {}
      }

      toast.success(recordId ? t('base.msg.record_updated') : t('base.msg.record_created'))

      if (!recordId && onBack) {
        onBack()
      } else if (savedId && !recordId) {
        // After creating, switch to view mode with the new record
        setMode('view')
      } else if (recordId) {
        setMode('view')
      }
    } catch (error) {
      console.error('Error saving record:', error)
      toast.error(t('base.msg.save_failed'))
    } finally {
      setLoading(false)
    }
  }

  const renderField = (fieldName: string, fieldDef: any) => {
    const isReadOnly = mode === 'view' || fieldDef.readonly

    const baseProps: any = {
      name: fieldName,
      label: fieldDef.string || fieldName,
      required: fieldDef.required,
      readonly: isReadOnly,
      value: formData[fieldName],
      onChange: (val: any) => handleInputChange(fieldName, val),
    }

    // Pass translation props for translatable fields
    if (fieldDef.translate) {
      baseProps.translate = true
      baseProps.translations = formData[`${fieldName}__translations`] || {}
      baseProps.onTranslationsSave = (trans: Record<string, string>) => handleInputChange(fieldName, trans)
      baseProps.token = token
    }

    // Check widget registry first — modules can override/extend field rendering
    if (fieldDef.widget) {
      const RegisteredWidget = getWidget(fieldDef.widget)
      if (RegisteredWidget) {
        return <RegisteredWidget {...baseProps} fieldDef={fieldDef} formData={formData} token={token} />
      }
    }

    switch (fieldDef.type) {
      case 'char':
      case 'string':
      case 'varchar':
        return <StringField {...baseProps} placeholder={fieldDef.placeholder} maxLength={fieldDef.length} />

      case 'text':
        return <TextField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />

      case 'html':
        return <HtmlField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />

      case 'integer':
      case 'smallint':
      case 'serial':
      case 'number':
        return <NumberField {...baseProps} type="integer" min={fieldDef.min} max={fieldDef.max} step={fieldDef.step} placeholder={fieldDef.placeholder} />

      case 'float':
      case 'double':
      case 'real':
        return <NumberField {...baseProps} type="float" min={fieldDef.min} max={fieldDef.max} step={fieldDef.step} placeholder={fieldDef.placeholder} />

      case 'decimal':
      case 'numeric':
        return <NumberField {...baseProps} type="float" step={fieldDef.step || Math.pow(10, -(fieldDef.scale || 2))} placeholder={fieldDef.placeholder} />

      case 'bigint':
      case 'bigserial':
        return <NumberField {...baseProps} type="integer" placeholder={fieldDef.placeholder} />

      case 'money':
        return (
          <MoneyField
            {...baseProps}
            currency={formData[`${fieldName}_currency`] || fieldDef.currency}
            onCurrencyChange={fieldDef.currencyField ? (c) => handleInputChange(`${fieldName}_currency`, c) : undefined}
          />
        )

      case 'boolean':
        return <BooleanField {...baseProps} value={!!formData[fieldName]} />

      case 'date':
        return <DateField {...baseProps} />

      case 'datetime':
      case 'timestamp':
      case 'timestamptz':
        return <DateField {...baseProps} includeTime />

      case 'time':
        return <TimeField {...baseProps} />

      case 'selection':
      case 'enum':
        return <SelectionField {...baseProps} options={fieldDef.selection || (fieldDef.enum || []).map((v: string) => [v, v])} placeholder={fieldDef.placeholder} />

      case 'many2one':
      case 'relation':
        return <Many2OneField {...baseProps} relation={fieldDef.relation || fieldDef.reference?.table} token={token} placeholder={fieldDef.placeholder} />

      case 'email':
        return <EmailField {...baseProps} placeholder={fieldDef.placeholder} />

      case 'phone':
        return <PhoneField {...baseProps} placeholder={fieldDef.placeholder} />

      case 'password':
        return <PasswordField {...baseProps} placeholder={fieldDef.placeholder} />

      case 'url':
        return <UrlField {...baseProps} placeholder={fieldDef.placeholder} />

      case 'slug':
        return <SlugField {...baseProps} placeholder={fieldDef.placeholder} />

      case 'color':
        return <ColorField {...baseProps} />

      case 'uuid':
        return <UuidField name={fieldName} label={fieldDef.string || fieldName} value={formData[fieldName]} readonly={isReadOnly} />

      case 'json':
      case 'jsonb':
        if (fieldDef.widget === 'page_builder') {
          return <PageBuilderField {...baseProps} />
        }
        return <JsonField {...baseProps} rows={fieldDef.rows} placeholder={fieldDef.placeholder} />

      case 'bytea':
      case 'blob':
      case 'binary':
        return <FileField {...baseProps} accept={fieldDef.accept} />

      case 'inet':
      case 'cidr':
      case 'macaddr':
        return <StringField {...baseProps} placeholder={fieldDef.placeholder || fieldDef.type.toUpperCase()} />

      case 'xml':
        return <TextField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows || 6} />

      case 'interval':
        return <StringField {...baseProps} placeholder={fieldDef.placeholder || 'e.g. 1 day 2 hours'} />

      case 'point':
      case 'line':
      case 'polygon':
        return <JsonField {...baseProps} rows={fieldDef.rows || 3} />

      case 'array':
        return <JsonField {...baseProps} rows={fieldDef.rows || 4} />

      case 'rating':
        return <RatingField {...baseProps} max={fieldDef.max} />

      case 'many2many':
        return <Many2ManyField {...baseProps} relation={fieldDef.relation} token={token} />

      case 'one2many':
        return (
          <One2ManyField
            {...baseProps}
            columns={fieldDef.columns}
            relation={fieldDef.relation}
            foreignKey={fieldDef.foreignKey}
            parentId={recordId}
            token={token}
            compute={fieldDef.compute}
            totals={fieldDef.totals}
            onTotalsChange={fieldDef.totals ? (totals) => {
              setFormData((prev: any) => ({ ...prev, ...totals }))
            } : undefined}
          />
        )

      default:
        return <StringField {...baseProps} placeholder={fieldDef.placeholder} />
    }
  }

  // Check if this view has a chatter widget declared
  const hasChatter = definition.fields && Object.entries(definition.fields).some(
    ([_k, v]: [string, any]) => v?.widget === 'chatter'
  )

  const renderFieldWrapper = (fieldName: string) => {
    const fieldDef = definition.fields?.[fieldName]
    if (!fieldDef) return null

    // Skip chatter widget fields — rendered separately below the form
    if (fieldDef.widget === 'chatter') return null

    if (mode === 'create' && SYSTEM_FIELDS.includes(fieldName)) {
      return null
    }

    const isFullWidth = fieldDef.colspan === 2 || fieldDef.type === 'one2many'

    return (
      <div key={fieldName} className={isFullWidth ? 'md:col-span-2' : ''}>
        {renderField(fieldName, fieldDef)}
        {fieldDef.help && (
          <p className="text-xs text-muted-foreground mt-1">{fieldDef.help}</p>
        )}
        {errors[fieldName] && (
          <p className="text-sm text-destructive mt-1">{errors[fieldName]}</p>
        )}
      </div>
    )
  }

  const renderGroup = (group: GroupDefinition, index: number) => {
    const cols = group.columns || 2
    return (
      <div key={group.string || `group-${index}`}>
        {group.string && (
          <>
            <h3 className="text-sm font-medium text-muted-foreground mb-3">{group.string}</h3>
            <Separator className="mb-4" />
          </>
        )}
        <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-4 mb-6`}>
          {group.fields.map((fieldName) => renderFieldWrapper(fieldName))}
        </div>
      </div>
    )
  }

  const renderGroups = (groups: GroupDefinition[]) => {
    return groups.map((group, i) => renderGroup(group, i))
  }

  const renderLayout = () => {
    let layout: LayoutDefinition

    if (definition.layout) {
      layout = definition.layout
    } else if (definition.groups) {
      layout = {
        header: definition.groups.map((g: any) => ({
          string: g.string,
          columns: 2,
          fields: g.fields
        }))
      }
    } else if (definition.fields) {
      layout = autoLayout(definition.fields)
    } else {
      return null
    }

    const headerGroups = layout.header || []
    const tabs = layout.tabs || []
    const footerGroups = layout.footer || []

    return (
      <>
        {/* Header groups (always visible, above tabs) */}
        {headerGroups.length > 0 && (
          <Card className="mb-4">
            <CardContent className="pt-6">
              {renderGroups(headerGroups)}
            </CardContent>
          </Card>
        )}

        {/* Tabbed sections */}
        {tabs.length > 0 && (
          <Card>
            <CardContent className="pt-6">
              <Tabs defaultValue={tabs[0]?.name ?? ''} className="w-full">
                <TabsList className="mb-4">
                  {tabs.map((tab) => (
                    <TabsTrigger key={tab.name} value={tab.name}>
                      {tab.name}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {tabs.map((tab) => (
                  <TabsContent key={tab.name} value={tab.name}>
                    {renderGroups(tab.groups)}
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        )}

        {/* Footer groups (always visible, below tabs) */}
        {footerGroups.length > 0 && (
          <Card className="mt-4">
            <CardContent className="pt-6">
              {renderGroups(footerGroups)}
            </CardContent>
          </Card>
        )}
      </>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            {onBack && (
              <Button type="button" variant="ghost" size="icon" onClick={onBack}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <h1 className="text-2xl font-bold">{definition.name}</h1>
            {mode === 'view' && (
              <span className="text-sm text-muted-foreground">{t('base.view.view_mode')}</span>
            )}
          </div>
          <div className="flex gap-2">
            {onBack && mode !== 'create' && (
              <Button type="button" variant="outline" onClick={onBack}>
                {t('base.action.back_to_list')}
              </Button>
            )}
            {/* ActionToolbar: bound actions + print + custom toolbar actions */}
            {mode === 'view' && recordId && (
              <ActionToolbar
                boundActions={boundActions}
                record={formData}
                onExecuteAction={executeAction}
                isActionLoading={isActionLoading}
                onPrint={handlePrint}
                showPrint={definition.print !== false}
                actions={definition.toolbar?.actions || definition.actions}
                onAction={(action: ToolbarAction) => {
                  if (action.type === 'object' && action.method) {
                    const modelName = modelToEndpoint(definition.model || '')
                    fetch(`/api/v1/${modelName}/action/${action.method}`, {
                      method: 'POST',
                      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ids: [recordId] }),
                    })
                      .then((r) => r.json())
                      .then(() => fetchRecord())
                      .catch(() => {})
                  }
                }}
              />
            )}
            {mode === 'view' && definition.edit && (
              <Button type="button" onClick={() => setMode('edit')}>
                <Pencil className="h-4 w-4" />
                {t('base.action.edit')}
              </Button>
            )}
            {mode === 'edit' && (
              <>
                <Button type="button" variant="outline" onClick={() => recordId ? setMode('view') : onBack?.()}>
                  <X className="h-4 w-4" />
                  {t('base.action.cancel')}
                </Button>
                <Button type="submit">
                  <Save className="h-4 w-4" />
                  {t('base.action.save')}
                </Button>
              </>
            )}
            {mode === 'create' && (
              <>
                {onBack && (
                  <Button type="button" variant="outline" onClick={onBack}>
                    <X className="h-4 w-4" />
                    {t('base.action.discard')}
                  </Button>
                )}
                <Button type="submit">
                  <Save className="h-4 w-4" />
                  {t('base.action.create')}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Form Content with Layout */}
        {renderLayout()}
      </form>

      {/* Chatter Widget — shown for existing records when view declares chatter */}
      {hasChatter && recordId && mode !== 'create' && (
        <div className="mt-6">
          <ChatterWidget model={definition.model} recordId={recordId} token={token} />
        </div>
      )}

      {/* Print template picker dialog */}
      <PrintTemplateDialog
        open={showPrintPicker}
        onOpenChange={setShowPrintPicker}
        templates={printTemplates}
        onSelect={(templateId) => printWithTemplate(templateId)}
      />
    </div>
  )
}
