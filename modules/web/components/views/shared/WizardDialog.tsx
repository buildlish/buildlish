import React, { useState, useCallback } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { modelToEndpoint } from '@/lib/utils'
import { renderField } from '../fields'
import type { ActionResponse } from '@/hooks/useServerActions'
import { useTranslation } from '@/lib/i18n'

export interface WizardDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  fields: Record<string, any>
  /** Layout groups — if omitted, renders all fields in a single 2-column grid */
  groups?: Array<{ string?: string; columns?: number; fields: string[] }>
  /** Action code to call on submit with the wizard form data */
  onSubmit: string
  model: string
  recordIds: string[]
  token: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Default values for wizard fields */
  defaults?: Record<string, any>
  /** Called after successful submit to handle chained responses */
  onActionResponse?: (response: ActionResponse) => void
  /** Called on successful submit to refresh parent */
  onSuccess?: () => void
}

const SIZE_CLASSES: Record<string, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

/**
 * WizardDialog — a modal that renders a dynamic form from an action response.
 *
 * Server methods can return:
 *   { effect: 'wizard', title: '...', fields: { ... }, onSubmit: 'methodName' }
 *
 * This dialog renders the fields, collects input, and submits back to
 * POST /api/v1/:model/action/:onSubmit with { ids, params: formData }.
 *
 * Better than Odoo: No TransientModel needed — the wizard definition
 * comes inline from the action method response.
 */
export const WizardDialog: React.FC<WizardDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  fields,
  groups,
  onSubmit,
  model,
  recordIds,
  token,
  size = 'md',
  defaults,
  onActionResponse,
  onSuccess,
}) => {
  const { t } = useTranslation()
  const [formData, setFormData] = useState<Record<string, any>>(() => {
    // Initialize with defaults and field default values
    const initial: Record<string, any> = { ...defaults }
    for (const [name, def] of Object.entries(fields)) {
      if (initial[name] === undefined && (def as any).default !== undefined) {
        initial[name] = (def as any).default
      }
    }
    return initial
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const handleChange = useCallback((fieldName: string, value: any) => {
    setFormData(prev => ({ ...prev, [fieldName]: value }))
    setErrors(prev => ({ ...prev, [fieldName]: '' }))
  }, [])

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {}
    for (const [name, def] of Object.entries(fields)) {
      const fieldDef = def as any
      if (fieldDef.required && (formData[name] === undefined || formData[name] === '' || formData[name] === null)) {
        newErrors[name] = t('base.wizard.field_required', { field: fieldDef.string || name })
      }
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return

    setSubmitting(true)
    try {
      const endpoint = modelToEndpoint(model)
      const response = await fetch(`/api/v1/${endpoint}/action/${onSubmit}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids: recordIds, params: formData }),
      })

      if (response.ok) {
        const result = await response.json()

        // Handle response — always refresh first, then close dialog
        if (result.data && typeof result.data === 'object' && result.data.effect) {
          // Structured response (notification, chained wizard, etc.)
          onSuccess?.()  // Refresh parent form data
          onActionResponse?.(result.data)  // Handle effect (toast, chained wizard, etc.)
          onOpenChange(false)  // Close AFTER callbacks so they're not interrupted
        } else {
          toast.success(result.message || t('base.msg.action_completed'))
          onSuccess?.()
          onOpenChange(false)
        }
      } else {
        const err = await response.json()
        toast.error(err.error || t('base.msg.action_failed'))
      }
    } catch (error) {
      console.error('Wizard submit failed:', error)
      toast.error(t('base.msg.action_failed'))
    } finally {
      setSubmitting(false)
    }
  }

  const renderWizardField = (fieldName: string) => {
    const fieldDef = fields[fieldName]
    if (!fieldDef) return null

    const isFullWidth = fieldDef.colspan === 2 ||
      ['text', 'html', 'one2many', 'json', 'jsonb'].includes(fieldDef.type)

    return (
      <div key={fieldName} className={isFullWidth ? 'md:col-span-2' : ''}>
        {renderField({
          fieldName,
          fieldDef,
          value: formData[fieldName],
          onChange: (val: any) => handleChange(fieldName, val),
          token,
          readonly: fieldDef.readonly || false,
          formData,
        })}
        {fieldDef.help && (
          <p className="text-xs text-muted-foreground mt-1">{fieldDef.help}</p>
        )}
        {errors[fieldName] && (
          <p className="text-sm text-destructive mt-1">{errors[fieldName]}</p>
        )}
      </div>
    )
  }

  const renderContent = () => {
    // If groups are provided, render them with headings
    if (groups && groups.length > 0) {
      return groups.map((group, idx) => {
        const cols = group.columns || 2
        return (
          <div key={group.string || `group-${idx}`}>
            {group.string && (
              <>
                <h3 className="text-sm font-medium text-muted-foreground mb-3">
                  {group.string}
                </h3>
                <Separator className="mb-4" />
              </>
            )}
            <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-4 mb-4`}>
              {group.fields.map(renderWizardField)}
            </div>
          </div>
        )
      })
    }

    // Default: render all fields in a 2-column grid
    const fieldNames = Object.keys(fields)
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fieldNames.map(renderWizardField)}
      </div>
    )
  }

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={sizeClass}>
        <DialogHeader>
          <DialogTitle>{t(title)}</DialogTitle>
          {description && <DialogDescription>{t(description)}</DialogDescription>}
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <div className="px-1 py-2">
            {renderContent()}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            {t('base.action.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('base.action.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
