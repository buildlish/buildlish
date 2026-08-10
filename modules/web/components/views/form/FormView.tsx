import React, { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import { ArrowLeft, Pencil, Save, X, PanelRightOpen, MoreHorizontal, Copy, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { saveAs } from 'file-saver'
import { modelToEndpoint } from '@/lib/utils'
import { useModelDetail, modelKeys } from '@/hooks/useModelQuery'
import { useNavigationStore } from '@/stores/navigation'
import { useRecordActions } from '@/hooks/useRecordActions'
import { useServerActions } from '@/hooks/useServerActions'
import { ActionToolbar } from '../shared/ActionToolbar'
import type { ToolbarAction } from '../shared/ActionToolbar'
import { PrintTemplateDialog } from '../shared/PrintTemplateDialog'
import { FormValidationProvider, type FormValidationApi } from '@/lib/validation/FormValidationContext'
import type { PrintTemplate } from '../shared/PrintTemplateDialog'
import { renderField } from '../fields'
import type { GroupDefinition, LayoutDefinition, DynamicTabDefinition } from '@/types/view.types'
import { useDynamicTabs } from '@/hooks/useDynamicTabs'
import { ChatterWidget } from '../shared/ChatterWidget'
import { StatusBar } from '../shared/StatusBar'
import { SmartButtons } from '../shared/SmartButtons'
import { WizardDialog } from '../shared/WizardDialog'
import type { ActionResponse, ServerAction } from '@/hooks/useServerActions'
import { useTranslation } from '@/lib/i18n'
import { FormSidebar } from '../shared/FormSidebar'
import { useFormShortcuts } from '@/hooks/useKeyboardShortcuts'
import { Slot } from '@/core/useComponent'

/**
 * Resolve header actions from unified `header.actions` config (with backward compat).
 *
 * Supports mixed array: string (DB server action code) + ActionDefinition (inline).
 * Falls back to legacy: serverActions → toolbar.actions → actions.
 */
function resolveHeaderActions(
  definition: any,
  serverActions: Record<string, ServerAction>,
): ToolbarAction[] {
  // Resolve raw action list from unified header or legacy props
  const rawActions: (string | any)[] =
    definition.header?.actions
    || definition.serverActions
    || definition.toolbar?.actions
    || definition.actions
    || []

  return rawActions
    .map((item: string | any) => {
      if (typeof item === 'string') {
        // DB server action reference — look up from fetched actions
        const action = serverActions[item]
        if (!action) return null
        // Build combined domain: states restriction + explicit domain
        const conditions: any[] = []
        if (action.states?.length) {
          conditions.push([action.stateField || 'status', 'in', action.states])
        }
        if (action.domain && Array.isArray(action.domain)) {
          conditions.push(...action.domain)
        }
        return {
          id: `server_${item}`,
          name: action.label,
          type: 'object' as const,
          method: item,
          icon: action.icon,
          confirm: action.confirm,
          primary: true,
          domain: conditions.length ? conditions : undefined,
        }
      }
      // Inline action definition — pass through directly
      return item
    })
    .filter(Boolean) as ToolbarAction[]
}

interface FormViewProps {
  definition: any
  token: string
  recordId?: string
  mode?: 'create' | 'edit' | 'view'
  onBack?: () => void
  /**
   * Ordered sibling record ids from the list that opened this form.
   * Enables ERPNext-style prev/next chevrons in the toolbar. The
   * caller is responsible for the actual navigation (via
   * `onOpenRecord`) — this component only computes the
   * disabled-state and fires the callback on click.
   */
  siblingIds?: string[]
  onOpenRecord?: (id: string) => void
}

const SYSTEM_FIELDS = ['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'tenantId']

/**
 * Auto-generates a layout from a flat fields object.
 * Groups fields by type category into logical sections.
 */
function autoLayout(fields: Record<string, any>, t: (key: string) => string): LayoutDefinition {
  const fieldNames = Object.keys(fields).filter(f => !SYSTEM_FIELDS.includes(f))

  const primary: string[] = []
  const relations: string[] = []
  const details: string[] = []
  const meta: string[] = []

  for (const name of fieldNames) {
    const def = fields[name]
    const type = def.type

    if (type === 'many2one' || type === 'relation' || type === 'many2many') {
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
    groups.push({ string: t('base.form.general'), columns: 2, fields: primary })
  }
  if (relations.length > 0) {
    groups.push({ string: t('base.form.relations'), columns: 2, fields: relations })
  }
  if (details.length > 0) {
    groups.push({ string: t('base.form.details'), columns: 1, fields: details })
  }
  if (meta.length > 0) {
    groups.push({ string: t('base.form.other'), columns: 2, fields: meta })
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

export const FormView: React.FC<FormViewProps> = ({ definition, token, recordId, mode: initialMode, onBack, siblingIds, onOpenRecord }) => {
  const [formData, setFormData] = useState<any>({})
  const [errors, setErrors] = useState<any>({})
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode || (recordId ? 'view' : 'create'))
  const setRecordName = useNavigationStore((s) => s.setRecordName)
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  // Fetch record via react-query
  const { data: recordData, isLoading: recordLoading } = useModelDetail({
    model: definition.model,
    id: recordId || '',
    token,
    enabled: !!recordId,
  })

  // Sync query data → editable formData
  useEffect(() => {
    if (recordData) {
      setFormData(recordData)
      setRecordName(getRecordDisplayName(recordData, definition))
    }
  }, [recordData])

  // Seed defaults on create — pulls `default` from each field def
  // (viewEnricher already copies them down from the model schema), so
  // a new Contact form pre-selects kind='individual', toggles isActive
  // on, applies any other model defaults without per-form wiring.
  useEffect(() => {
    if (mode !== 'create' || recordId) return
    const fields = (definition?.fields || {}) as Record<string, any>
    const seed: Record<string, any> = {}
    for (const [name, def] of Object.entries(fields)) {
      if (def && Object.prototype.hasOwnProperty.call(def, 'default') && def.default !== undefined) {
        seed[name] = def.default
      }
    }
    if (Object.keys(seed).length > 0) {
      // Don't clobber anything the user has already typed.
      setFormData((prev: any) => ({ ...seed, ...(prev || {}) }))
    }
    // Only seed once per view definition — re-running on every render
    // would overwrite user edits.
  }, [definition?.id, mode, recordId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Dynamic tabs from related model
  const dynamicTabConfig = definition.layout?.dynamicTabs as DynamicTabDefinition | undefined
  const { tabs: dynamicTabs } = useDynamicTabs(dynamicTabConfig, token)

  // Print template picker state
  const [printTemplates, setPrintTemplates] = useState<PrintTemplate[]>([])
  const [showPrintPicker, setShowPrintPicker] = useState(false)
  const [showSidebar, setShowSidebar] = useState(false)

  // Keyboard shortcuts
  const formSubmitRef = React.useRef<HTMLFormElement>(null)
  // FormValidationProvider mirrors its api into this ref so handleSubmit
  // (defined in the same component, i.e. outside the provider subtree)
  // can call `validationApiRef.current.submit(...)` to gate the save
  // through client-side field validation.
  const validationApiRef = React.useRef<FormValidationApi | null>(null)
  useFormShortcuts({
    onSave: () => {
      if (mode === 'edit' || mode === 'create') {
        formSubmitRef.current?.requestSubmit()
      }
    },
    onEdit: definition.edit ? () => setMode('edit') : undefined,
    onDiscard: () => {
      if (mode === 'edit' && recordId) setMode('view')
      else if (mode === 'create') onBack?.()
    },
    onBack: onBack,
    isEditing: mode === 'edit' || mode === 'create',
  })

  // Fetch bound actions from Action model (DB-driven)
  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'form', token, () => fetchRecord()
  )

  // Workflow data via react-query
  const { data: workflowData } = useQuery({
    queryKey: ['model', definition.model, 'workflow', recordId],
    queryFn: async ({ signal }) => {
      const endpoint = modelToEndpoint(definition.model || '')
      const res = await fetch(`/api/v1/${endpoint}/workflow/${recordId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
        signal,
      })
      if (!res.ok) return null
      const result = await res.json()
      return result.data
    },
    enabled: !!definition._workflow && !!recordId,
  })

  // Print template existence check via react-query
  const { data: hasPrintTemplates = false } = useQuery({
    queryKey: ['model', definition.model, 'printTemplates', 'exists'],
    queryFn: async ({ signal }) => {
      const modelName = modelToEndpoint(definition.model)
      const res = await fetch(`/api/v1/${modelName}/print-templates`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })
      if (!res.ok) return false
      const result = await res.json()
      return Array.isArray(result?.data) && result.data.length > 0
    },
    enabled: !!definition.model && definition.print !== false,
    staleTime: 5 * 60_000,
  })

  // Counter to force SmartButtons re-fetch after actions
  const [smartButtonRefreshKey, setSmartButtonRefreshKey] = useState(0)

  // 3-dots overflow menu state (delete/duplicate/etc.). Each action has
  // its own busy + confirm dialog so the toolbar stays responsive even
  // during a slow round-trip.
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [actionBusy, setActionBusy] = useState<null | 'delete' | 'duplicate'>(null)

  // Duplicate is opt-in via `definition.duplicate !== false` (default
  // enabled). Models that ship `duplicate: false` (immutable records,
  // ledger entries, etc.) hide the menu item.
  const canDuplicate = !!recordId && mode !== 'create' && definition.duplicate !== false
  const canDelete = !!recordId && mode !== 'create' && definition.delete !== false
  const hasOverflow = canDuplicate || canDelete

  const navigationStore = useNavigationStore.getState

  const handleDelete = async () => {
    if (!recordId) return
    setActionBusy('delete')
    try {
      const res = await fetch(`/api/data/${definition.model}/${recordId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.error?.message || err?.error || 'Delete failed')
      }
      toast.success(t('base.action.deleted') || 'Deleted')
      // modelKeys.list expects (model, params); pass an empty params
      // object — we want to invalidate every list query for this model.
      queryClient.invalidateQueries({ queryKey: modelKeys.list(definition.model, {}) })
      // Return to the list view — the record we were viewing no longer exists.
      if (onBack) onBack()
      else navigationStore().navigateToList?.()
    } catch (e: any) {
      toast.error(typeof e?.message === 'string' ? e.message : 'Delete failed')
    } finally {
      setActionBusy(null)
      setDeleteConfirmOpen(false)
    }
  }

  const handleDuplicate = async () => {
    if (!recordId || !formData) return
    setActionBusy('duplicate')
    try {
      // Strip id + audit fields — let the server assign fresh ones.
      // Anything else copies verbatim so the new record is a faithful
      // clone the user can immediately edit.
      const { id: _id, createdAt, updatedAt, createdBy, updatedBy, ...payload } = formData as any
      const res = await fetch(`/api/data/${definition.model}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.error?.message || err?.error || 'Duplicate failed')
      }
      const result = await res.json()
      const newId = result?.data?.id || result?.id
      toast.success(t('base.action.duplicated') || 'Duplicated')
      queryClient.invalidateQueries({ queryKey: modelKeys.list(definition.model, {}) })
      // navigateToForm derives the model from active app context, so we
      // only pass the new record's id.
      if (newId) navigationStore().navigateToForm?.(newId)
    } catch (e: any) {
      toast.error(typeof e?.message === 'string' ? e.message : 'Duplicate failed')
    } finally {
      setActionBusy(null)
    }
  }

  // Invalidation-based refetch (replaces manual fetchRecord)
  const fetchRecord = () => {
    if (recordId) {
      queryClient.invalidateQueries({ queryKey: modelKeys.detail(definition.model, recordId) })
      queryClient.invalidateQueries({ queryKey: ['model', definition.model, 'workflow', recordId] })
      setSmartButtonRefreshKey((k) => k + 1)
    }
  }

  // Wizard dialog state (for Action Response Protocol)
  const [wizardState, setWizardState] = useState<{
    open: boolean
    response: ActionResponse | null
    ids: string[]
  }>({ open: false, response: null, ids: [] })

  /** Handle structured action responses from server actions */
  const handleActionResponse = (response: ActionResponse, _model: string, ids: string[]) => {
    switch (response.effect) {
      case 'wizard':
        setWizardState({ open: true, response, ids })
        break
      case 'redirect': {
        const targetModel = response.model || definition.model
        window.location.href = response.id
          ? `/${targetModel}/${response.id}`
          : `/${targetModel}`
        break
      }
      case 'notification':
        if (response.type === 'error') toast.error(response.message || t('base.view.error'))
        else if (response.type === 'warning') toast.warning(response.message || t('base.view.warning'))
        else toast.success(response.message || t('base.msg.action_completed'))
        fetchRecord()
        break
      case 'reload':
      case 'close':
        fetchRecord()
        break
      case 'download':
      case 'url':
        if (response.url) window.open(response.url, response.target || '_blank')
        break
    }
  }

  // Fetch server actions (DB-driven, seeded from modules/*/actions/)
  const {
    actions: serverActions,
    executeAction: executeServerAction,
  } = useServerActions(definition.model, token, () => fetchRecord(), handleActionResponse, 'form')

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
      if (!response.ok) throw new Error(t('base.msg.print_failed'))
      const blob = await response.blob()
      saveAs(blob, `${definition.name || 'document'}_${recordId}.pdf`)
      toast.success(t('base.msg.exported'))
    } catch (error: any) {
      toast.error(error.message || t('base.msg.print_failed'))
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

    // Client-side validation gate. The provider returns `false` (without
    // throwing) when validation fails; it has already populated the
    // errors map and scrolled to the first invalid field, so we just
    // bail out quietly. The empty handler is a no-op — we only need
    // the gate, not the success-path; the real save happens below.
    const api = validationApiRef.current
    if (api) {
      const ok = await api.submit(formData, () => true)
      if (ok === false) return
    }

    try {
      const o2mFields = getOne2ManyFields()

      // Separate parent data from one2many data, strip virtual __translations keys,
      // and convert FK {id, name} objects back to plain UUID strings for the server
      const parentData: any = {}
      for (const [key, value] of Object.entries(formData)) {
        if (o2mFields[key]) continue
        if (key.endsWith('__translations')) continue
        // FK-expanded values come as { id, name } objects — extract the id for saving
        if (value && typeof value === 'object' && !Array.isArray(value) && (value as any).id && (value as any).name) {
          parentData[key] = (value as any).id
        } else {
          parentData[key] = value
        }
      }

      // Clean up empty/invalid values — send null instead of NaN or empty strings
      for (const key of Object.keys(parentData)) {
        const v = parentData[key]
        if (v === '' || (typeof v === 'number' && isNaN(v))) {
          parentData[key] = null
        }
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
        try {
          const errBody = await response.json()
          toast.error(errBody.error || t('base.msg.save_failed'))
        } catch {
          toast.error(t('base.msg.save_failed'))
        }
        return
      }

      const result = await response.json()
      const savedId = result.data?.id || recordId

      // 2. Save one2many lines
      for (const [fieldName, fieldDef] of Object.entries(o2mFields)) {
        await saveOne2ManyLines(savedId, fieldName, fieldDef)
      }

      // 3. Invalidate queries to refresh computed totals
      if (savedId) {
        queryClient.invalidateQueries({ queryKey: modelKeys.detail(definition.model, savedId) })
        queryClient.invalidateQueries({ queryKey: modelKeys.all(definition.model) })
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
    }
  }

  const renderFormField = (fieldName: string, fieldDef: any) => {
    const isReadOnly = mode === 'view' || fieldDef.readonly

    return renderField({
      fieldName,
      fieldDef,
      value: formData[fieldName],
      onChange: (val: any) => handleInputChange(fieldName, val),
      token,
      readonly: isReadOnly,
      formData,
      translations: formData[`${fieldName}__translations`] || {},
      onTranslationsSave: (trans: Record<string, string>) => handleInputChange(fieldName, trans),
      parentId: recordId,
      onCurrencyChange: fieldDef.currencyField ? (c) => handleInputChange(`${fieldName}_currency`, c) : undefined,
      onTotalsChange: fieldDef.totals ? (totals) => {
        setFormData((prev: any) => ({ ...prev, ...totals }))
      } : undefined,
    })
  }

  // Chatter rendering rules — opt-OUT, not opt-IN.
  //
  // Old behaviour: only show when a field explicitly declared
  // `widget: 'chatter'`. That meant 95% of auto-generated views never
  // got it — which is the opposite of what the platform wants
  // (audit-style activity feed is the default expectation).
  //
  // New rule:
  //   1. Explicit `widget: 'chatter'` on a field → always show (legacy).
  //   2. `definition.chatter === false` → never show (lookup tables /
  //      lightweight ref data can disable cleanly).
  //   3. Otherwise → show by default on existing records.
  //
  // Tenants can override per-view via the view definition's `chatter`
  // field, per-model via `Model.chatter = false`, or globally by
  // overriding ChatterWidget in ComponentRegistry.
  const hasExplicitChatterField =
    definition.fields &&
    Object.entries(definition.fields).some(
      ([_k, v]: [string, any]) => v?.widget === 'chatter',
    )
  const hasChatter =
    hasExplicitChatterField || (definition as any).chatter !== false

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
        {renderFormField(fieldName, fieldDef)}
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
    const groupId = group.string || `group-${index}`
    return (
      <div key={groupId} data-studio-id={`group:${groupId}`} data-studio-type="group" data-studio-config={JSON.stringify({ string: group.string, columns: cols })}>
        {group.string && (
          <>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">{t(group.string)}</h3>
            <Separator className="mb-4" />
          </>
        )}
        <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-x-6 gap-y-4 mb-6`}>
          {group.fields.map((fieldName) => renderFieldWrapper(fieldName))}
        </div>
      </div>
    )
  }

  const renderGroups = (groups: GroupDefinition[] | undefined) => {
    if (!groups) return null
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
      layout = autoLayout(definition.fields, t)
    } else {
      return null
    }

    const headerGroups = layout.header || []
    const staticTabs = layout.tabs || []
    const footerGroups = layout.footer || []

    // Merge static tabs with dynamic tabs (from related model)
    const allTabs = [
      ...staticTabs,
      ...dynamicTabs.map(dt => ({
        name: dt.label,
        groups: dynamicTabConfig?.content || [],
        _dynamicTabRecordId: dt.id,
      })),
    ]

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

        {/* Tabbed sections (static + dynamic) */}
        {allTabs.length > 0 && (
          <Card>
            <CardContent className="pt-6">
              <Tabs defaultValue={allTabs[0]?.name ?? ''} className="w-full">
                <TabsList className="mb-4 flex-wrap">
                  {allTabs.map((tab) => (
                    <TabsTrigger key={tab.name} value={tab.name} data-studio-id={`tab:${tab.name}`} data-studio-type="tab" data-studio-config={JSON.stringify({ name: tab.name })}>
                      {t(tab.name)}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {allTabs.map((tab) => (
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

  if (recordLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <FormValidationProvider schema={definition.fields || {}} apiRef={validationApiRef}>
      <form ref={formSubmitRef} onSubmit={handleSubmit} noValidate data-studio-id={`view:${definition.id || 'form'}`} data-studio-type="view" data-view-id={definition.id} data-view-type="form" data-model={definition.model} data-studio-config={JSON.stringify({ name: definition.name, edit: definition.edit, search: definition.search, create: definition.create, delete: definition.delete })}>
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4" data-studio-id="component:form.header" data-studio-type="component" data-component-key="form.header">
          <div className="flex items-center gap-3">
            {onBack && (
              <Button type="button" variant="ghost" size="icon" onClick={onBack}>
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </Button>
            )}
            <h1 className="text-xl font-semibold">{t(definition.name)}</h1>
            {mode === 'view' && (
              <span className="text-sm text-muted-foreground">{t('base.view.view_mode')}</span>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            {onBack && mode !== 'create' && (
              <Button type="button" variant="outline" onClick={onBack}>
                {t('base.action.back_to_list')}
              </Button>
            )}
            {/* ActionToolbar: resolved from unified header.actions config */}
            {mode === 'view' && recordId && (() => {
              const headerActions = resolveHeaderActions(definition, serverActions)
              // Compute prev/next handlers from the sibling list the
              // caller threaded in. Undefined siblings → toolbar hides
              // the arrows entirely (falsy hasNav in ActionToolbar).
              const currentIndex = siblingIds && recordId ? siblingIds.indexOf(recordId) : -1
              const hasPrev = currentIndex > 0
              const hasNext = currentIndex >= 0 && currentIndex < (siblingIds?.length ?? 0) - 1
              const goPrev = () => { if (hasPrev && onOpenRecord) onOpenRecord(siblingIds![currentIndex - 1]!) }
              const goNext = () => { if (hasNext && onOpenRecord) onOpenRecord(siblingIds![currentIndex + 1]!) }
              return (
                <ActionToolbar
                  boundActions={boundActions}
                  record={formData}
                  onExecuteAction={executeAction}
                  isActionLoading={isActionLoading}
                  onPrint={handlePrint}
                  showPrint={hasPrintTemplates}
                  actions={headerActions}
                  onPrevRecord={siblingIds && onOpenRecord ? goPrev : undefined}
                  onNextRecord={siblingIds && onOpenRecord ? goNext : undefined}
                  hasPrevRecord={hasPrev}
                  hasNextRecord={hasNext}
                  onAction={(action: ToolbarAction) => {
                    if (action.type === 'object' && action.method) {
                      if (action.id?.startsWith('server_')) {
                        executeServerAction(action.method, [recordId!])
                      } else {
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
                    }
                  }}
                />
              )
            })()}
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
            {/* Slot: modules can inject custom form header actions */}
            <Slot
              name="slot.form.actions"
              context={{ model: definition.model }}
              slotProps={{ token, recordId, formData, mode, definition }}
              className="flex items-center gap-2"
            />
            {/* Overflow menu — single-record actions that don't deserve
                their own toolbar button (delete / duplicate / archive
                / share). `hasOverflow` already collapses to false in
                create mode because canDelete/canDuplicate both gate on
                `mode !== 'create'`, so no extra check is needed here. */}
            {hasOverflow && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label={t('base.action.more') || 'More actions'}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {canDuplicate && (
                    <DropdownMenuItem
                      onClick={handleDuplicate}
                      disabled={actionBusy === 'duplicate'}
                    >
                      <Copy className="h-4 w-4" />
                      {t('base.action.duplicate') || 'Duplicate'}
                    </DropdownMenuItem>
                  )}
                  {canDelete && canDuplicate && <DropdownMenuSeparator />}
                  {canDelete && (
                    <DropdownMenuItem
                      onClick={() => setDeleteConfirmOpen(true)}
                      disabled={actionBusy === 'delete'}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      {t('base.action.delete') || 'Delete'}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {/* Sidebar toggle — for existing records */}
            {recordId && mode !== 'create' && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title={t('base.sidebar.record_details') || 'Record Details'}
                onClick={() => setShowSidebar(true)}
              >
                <PanelRightOpen className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* StatusBar — workflow state pipeline */}
        {definition._workflow && recordId && mode !== 'create' && workflowData && (
          <div className="mb-4" data-studio-id="component:statusbar" data-studio-type="component" data-component-key="statusbar">
            <StatusBar
              workflow={definition._workflow}
              currentState={formData[definition._workflow.field] || workflowData.currentState}
              transitions={workflowData.transitions}
              readonly={mode !== 'view'}
              onTransition={async (toState: string) => {
                try {
                  const endpoint = modelToEndpoint(definition.model || '')
                  const res = await fetch(`/api/v1/${endpoint}/${recordId}`, {
                    method: 'PATCH',
                    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ [definition._workflow.field]: toState }),
                  })
                  if (res.ok) {
                    toast.success(t('base.msg.status_changed', { state: toState }))
                    fetchRecord()
                  } else {
                    const err = await res.json()
                    toast.error(err.error || t('base.msg.transition_failed'))
                  }
                } catch {
                  toast.error(t('base.msg.transition_failed'))
                }
              }}
            />
          </div>
        )}

        {/* Smart buttons — related record counts (between StatusBar and form) */}
        {(definition.header?.smartButtons || definition.smartButtons) && recordId && mode !== 'create' && (
          <div className="mb-4" data-studio-id="component:smartbuttons" data-studio-type="component" data-component-key="smartbuttons">
            <SmartButtons
              buttons={definition.header?.smartButtons || definition.smartButtons}
              record={formData}
              token={token}
              refreshKey={smartButtonRefreshKey}
              onNavigate={(targetModel, domain) => {
                useNavigationStore.getState().navigateToModelList(targetModel, domain as any[])
              }}
            />
          </div>
        )}

        {/* Slot: before form content — modules can inject banners, alerts, etc. */}
        <Slot
          name="slot.form.before"
          context={{ model: definition.model }}
          slotProps={{ token, recordId, formData, mode, definition }}
        />

        {/* Form Content with Layout */}
        {renderLayout()}

        {/* Slot: after form content — modules can inject extra sections */}
        <Slot
          name="slot.form.after"
          context={{ model: definition.model }}
          slotProps={{ token, recordId, formData, mode, definition }}
        />
      </form>
      </FormValidationProvider>

      {/* Chatter Widget — shown for existing records when view declares chatter */}
      {hasChatter && recordId && mode !== 'create' && (
        <div className="mt-6" data-studio-id="component:chatter" data-studio-type="component" data-component-key="chatter">
          <ChatterWidget model={definition.model} recordId={recordId} token={token} record={formData} />
        </div>
      )}

      {/* Print template picker dialog */}
      <PrintTemplateDialog
        open={showPrintPicker}
        onOpenChange={setShowPrintPicker}
        templates={printTemplates}
        onSelect={(templateId) => printWithTemplate(templateId)}
      />

      {/* Wizard dialog — dynamic form from action response */}
      {wizardState.response && (
        <WizardDialog
          open={wizardState.open}
          onOpenChange={(open) => setWizardState(prev => ({ ...prev, open }))}
          title={wizardState.response.title || t('base.view.actions')}
          fields={wizardState.response.fields || {}}
          onSubmit={wizardState.response.onSubmit || ''}
          model={definition.model}
          recordIds={wizardState.ids}
          token={token}
          size={wizardState.response.size}
          onSuccess={() => fetchRecord()}
          onActionResponse={(resp) => {
            handleActionResponse(resp, definition.model, wizardState.ids)
          }}
        />
      )}

      {/* Record details sidebar */}
      {recordId && (
        <FormSidebar
          open={showSidebar}
          onOpenChange={setShowSidebar}
          model={definition.model}
          recordId={recordId}
          record={formData}
          token={token}
          definition={definition}
          title={getRecordDisplayName(formData, definition) || t(definition.name)}
        />
      )}

      {/* Delete confirmation — uses shadcn AlertDialog so it sits above
          any open form, even if the user has the sidebar drawer open. */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('base.dialog.delete_title') || 'Delete this record?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.dialog.delete_desc') ||
                'This record will be removed. Linked records will keep their references but lose the link.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionBusy === 'delete'}>
              {t('base.action.cancel') || 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDelete() }}
              disabled={actionBusy === 'delete'}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionBusy === 'delete'
                ? (t('base.action.deleting') || 'Deleting…')
                : (t('base.action.delete') || 'Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
