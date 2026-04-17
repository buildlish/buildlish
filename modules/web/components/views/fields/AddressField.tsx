import React, { useState, useRef, useEffect } from 'react'
import { FieldLabel } from './FieldLabel'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { MapPin, Loader2, Search } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface AddressValue {
  line1?: string
  line2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  lat?: number
  lng?: number
  formatted?: string
}

interface AddressFieldProps {
  name: string
  label: string
  required?: boolean
  value?: AddressValue | string
  onChange?: (value: AddressValue) => void
  readonly?: boolean
  help?: string
  /** Show individual fields (default: true) */
  detailed?: boolean
}

export const AddressField: React.FC<AddressFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  help,
  detailed = true,
}) => {
  const { t } = useTranslation()

  // Normalize value
  const addr: AddressValue = typeof value === 'string'
    ? { formatted: value, line1: value }
    : (value || {})

  const updateField = (field: keyof AddressValue, val: string) => {
    onChange?.({ ...addr, [field]: val })
  }

  if (readonly) {
    const formatted = addr.formatted || [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode, addr.country].filter(Boolean).join(', ')
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-start gap-2">
          {formatted ? (
            <>
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
              <span>{formatted}</span>
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      </div>
    )
  }

  if (!detailed) {
    // Simple single-line address
    return (
      <div className="space-y-1.5">
        <FieldLabel htmlFor={name} label={label} required={required} help={help} />
        <div className="relative">
          <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id={name}
            value={addr.formatted || addr.line1 || ''}
            onChange={(e) => onChange?.({ ...addr, formatted: e.target.value, line1: e.target.value })}
            placeholder={t('base.field.enter_address') || 'Enter address...'}
            className="ps-8"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="space-y-2 rounded-md border p-3 bg-card">
        <div>
          <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            {t('base.field.address_line1') || 'Address Line 1'}
          </label>
          <Input
            value={addr.line1 || ''}
            onChange={(e) => updateField('line1', e.target.value)}
            placeholder={t('base.field.street') || 'Street address'}
            className="mt-0.5 h-8 text-sm"
          />
        </div>
        <div>
          <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            {t('base.field.address_line2') || 'Address Line 2'}
          </label>
          <Input
            value={addr.line2 || ''}
            onChange={(e) => updateField('line2', e.target.value)}
            placeholder={t('base.field.apt_suite') || 'Apt, Suite, Building'}
            className="mt-0.5 h-8 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {t('base.field.city') || 'City'}
            </label>
            <Input
              value={addr.city || ''}
              onChange={(e) => updateField('city', e.target.value)}
              className="mt-0.5 h-8 text-sm"
            />
          </div>
          <div>
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {t('base.field.state') || 'State / Province'}
            </label>
            <Input
              value={addr.state || ''}
              onChange={(e) => updateField('state', e.target.value)}
              className="mt-0.5 h-8 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {t('base.field.postal_code') || 'Postal Code'}
            </label>
            <Input
              value={addr.postalCode || ''}
              onChange={(e) => updateField('postalCode', e.target.value)}
              className="mt-0.5 h-8 text-sm"
            />
          </div>
          <div>
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {t('base.field.country') || 'Country'}
            </label>
            <Input
              value={addr.country || ''}
              onChange={(e) => updateField('country', e.target.value)}
              className="mt-0.5 h-8 text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
