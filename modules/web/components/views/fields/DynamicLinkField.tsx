import React, { useState, useEffect } from 'react'
import { FieldLabel } from './FieldLabel'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Many2OneField } from './Many2OneField'
import { modelToEndpoint } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface DynamicLinkFieldProps {
  name: string
  label: string
  required?: boolean
  /** The field name that stores the selected model/doctype */
  linkTypeField: string
  /** Current value of the link type field (model name) */
  linkType?: string
  /** Current value (the record ID) */
  value?: string
  onChange?: (value: string) => void
  onLinkTypeChange?: (model: string) => void
  readonly?: boolean
  token: string
  help?: string
  /** Available models to link to (if not provided, fetches from schema-info) */
  options?: Array<{ tableName: string; className: string }>
}

export const DynamicLinkField: React.FC<DynamicLinkFieldProps> = ({
  name,
  label,
  required = false,
  linkTypeField,
  linkType,
  value,
  onChange,
  onLinkTypeChange,
  readonly = false,
  token,
  help,
  options: externalOptions,
}) => {
  const { t } = useTranslation()
  const [modelOptions, setModelOptions] = useState<Array<{ tableName: string; className: string }>>(externalOptions || [])

  // Fetch available models
  useEffect(() => {
    if (externalOptions) return
    fetch('/api/maker/schema-info', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then(result => {
        if (result?.data?.models) {
          setModelOptions(result.data.models)
        }
      })
      .catch(() => {})
  }, [token, externalOptions])

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-2">
          {linkType && (
            <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
              {linkType}
            </span>
          )}
          {value ? <span>{value}</span> : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="grid grid-cols-2 gap-2">
        {/* Model type selector */}
        <Select
          value={linkType || ''}
          onValueChange={(val) => {
            onLinkTypeChange?.(val)
            onChange?.('') // Reset record when model changes
          }}
        >
          <SelectTrigger className="h-9">
            <SelectValue placeholder={t('base.field.select_model') || 'Select model...'} />
          </SelectTrigger>
          <SelectContent>
            {modelOptions.map(m => (
              <SelectItem key={m.tableName} value={m.tableName}>
                {m.className}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Record selector (Many2One for the selected model) */}
        {linkType ? (
          <Many2OneField
            name={name}
            label=""
            value={value}
            onChange={(val) => onChange?.(val)}
            relation={linkType}
            token={token}
            placeholder={t('base.field.select_record') || 'Select record...'}
          />
        ) : (
          <div className="h-9 rounded-md border bg-muted/50 flex items-center px-3 text-xs text-muted-foreground">
            {t('base.field.select_model_first') || 'Select a model first'}
          </div>
        )}
      </div>
    </div>
  )
}
