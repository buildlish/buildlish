import React, { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { modelToEndpoint } from '@/lib/utils'
import { renderField } from '../fields'
import { FormValidationProvider, type FormValidationApi } from '@/lib/validation/FormValidationContext'
import { useTranslation } from '@/lib/i18n'

const SYSTEM_FIELDS = [
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId',
]

interface QuickEntryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Table name or PascalCase model name for the related model */
  relation: string
  token: string
  /** Called when a new record is successfully created */
  onCreated: (record: { id: string; name: string }) => void
  /** Optional initial values for the form */
  initialValues?: Record<string, any>
  /** Optional title override */
  title?: string
}

export const QuickEntryDialog: React.FC<QuickEntryDialogProps> = ({
  open,
  onOpenChange,
  relation,
  token,
  onCreated,
  initialValues = {},
  title,
}) => {
  const { t } = useTranslation()
  const [formDef, setFormDef] = useState<any>(null)
  const [formState, setFormState] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  // FormValidationProvider mirrors its api here so handleSubmit can run
  // validateAll() without descending into the provider subtree. Inline
  // errors render under each field via the renderField wrapper.
  const validationApiRef = useRef<FormValidationApi | null>(null)

  // Fetch the form view definition for this model
  useEffect(() => {
    if (!open || !relation) return
    setFormDef(null)
    setFormState({ ...initialValues })
    fetchFormDef()
  }, [open, relation])

  const fetchFormDef = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/views/${encodeURIComponent(relation)}/form`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const result = await res.json()
        setFormDef(result.data)
      } else {
        // Fallback: fetch model schema
        const endpoint = modelToEndpoint(relation)
        const schemaRes = await fetch(`/api/data/${endpoint}?limit=0`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (schemaRes.ok) {
          const schemaResult = await schemaRes.json()
          if (schemaResult.meta?.schema) {
            setFormDef({
              model: relation,
              name: relation,
              fields: schemaResult.meta.schema,
            })
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch form definition:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleFieldChange = (fieldName: string, value: any) => {
    setFormState(prev => ({ ...prev, [fieldName]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formDef) return

    const api = validationApiRef.current
    if (api) {
      const ok = await api.submit(formState, () => true)
      if (ok === false) return
    }

    setSaving(true)
    try {
      const endpoint = modelToEndpoint(formDef.model || relation)
      const submitData: any = {}

      for (const [key, value] of Object.entries(formState)) {
        if (SYSTEM_FIELDS.includes(key)) continue
        if (value === '' || value === undefined) continue
        // Extract ID from FK objects
        if (value && typeof value === 'object' && !Array.isArray(value) && (value as any).id) {
          submitData[key] = (value as any).id
        } else {
          submitData[key] = value
        }
      }

      const res = await fetch(`/api/data/${endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || t('base.msg.create_failed'))
        return
      }

      const result = await res.json()
      const record = result.data

      // Derive display name
      const displayName = record.name || record.displayName || record.title || record.code
        || record.firstName || record.email || `#${record.id?.slice(0, 8)}`

      toast.success(t('base.msg.record_created'))
      onCreated({ id: record.id, name: displayName })
      onOpenChange(false)
    } catch (err) {
      toast.error(t('base.msg.create_failed'))
    } finally {
      setSaving(false)
    }
  }

  // Determine which fields to show in quick entry
  const getQuickEntryFields = (): string[] => {
    if (!formDef?.fields) return []
    const fields = Object.entries(formDef.fields as Record<string, any>)
      .filter(([name, def]) => {
        if (SYSTEM_FIELDS.includes(name)) return false
        if ((def as any).type === 'one2many') return false
        if ((def as any).widget === 'chatter') return false
        // Show required fields + first few optional fields
        return true
      })
      .sort(([, a], [, b]) => {
        // Required fields first
        if ((a as any).required && !(b as any).required) return -1
        if (!(a as any).required && (b as any).required) return 1
        return 0
      })
      .map(([name]) => name)

    // For quick entry, limit to ~8 fields
    return fields.slice(0, 8)
  }

  const quickFields = getQuickEntryFields()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            {title || t('base.dialog.quick_create', { name: formDef?.name || relation })}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t('base.dialog.quick_create_desc') || 'Create a new record quickly'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : formDef ? (
          <FormValidationProvider schema={formDef.fields || {}} apiRef={validationApiRef}>
          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3 max-h-[60vh] overflow-y-auto px-1 py-2">
              {quickFields.map((fieldName) => {
                const fieldDef = formDef.fields[fieldName]
                if (!fieldDef) return null
                const isFullWidth = fieldDef.type === 'text' || fieldDef.type === 'html' || fieldDef.colspan === 2
                return (
                  <div key={fieldName} className={isFullWidth ? 'md:col-span-2' : ''}>
                    {renderField({
                      fieldName,
                      fieldDef,
                      value: formState[fieldName],
                      onChange: (val: any) => handleFieldChange(fieldName, val),
                      token,
                      formData: formState,
                    })}
                  </div>
                )
              })}
            </div>

            <Separator className="my-3" />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                {t('base.action.cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('base.action.create')}
              </Button>
            </DialogFooter>
          </form>
          </FormValidationProvider>
        ) : (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t('base.msg.unable_to_load_form') || 'Unable to load form'}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
