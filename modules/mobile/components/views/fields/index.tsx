export { FieldLabel } from './FieldLabel'
export { StringField } from './StringField'
export { TextField } from './TextField'
export { NumberField } from './NumberField'
export { BooleanField } from './BooleanField'
export { SelectionField } from './SelectionField'
export { DateField } from './DateField'
export { Many2OneField } from './Many2OneField'
export { EmailField } from './EmailField'
export { PhoneField } from './PhoneField'
export { UrlField } from './UrlField'
export { MoneyField } from './MoneyField'
export { PasswordField } from './PasswordField'

import React from 'react'
import type { FieldDefinition } from '../../../types/view.types'
import { StringField } from './StringField'
import { TextField } from './TextField'
import { NumberField } from './NumberField'
import { BooleanField } from './BooleanField'
import { SelectionField } from './SelectionField'
import { DateField } from './DateField'
import { Many2OneField } from './Many2OneField'
import { EmailField } from './EmailField'
import { PhoneField } from './PhoneField'
import { UrlField } from './UrlField'
import { MoneyField } from './MoneyField'
import { PasswordField } from './PasswordField'

interface RenderFieldProps {
  name: string
  fieldDef: FieldDefinition
  value: any
  onChange?: (value: any) => void
  readonly?: boolean
  error?: string
}

/**
 * Renders the appropriate field component based on field type.
 * Mirrors the web FormView's field type switch statement.
 */
export function renderField({ name, fieldDef, value, onChange, readonly, error }: RenderFieldProps) {
  const label = fieldDef.string || name
  const common = { name, label, value, onChange, readonly, error, required: fieldDef.required }

  switch (fieldDef.type) {
    case 'boolean':
      return <BooleanField {...common} />

    case 'integer':
      return <NumberField {...common} type="integer" />

    case 'float':
    case 'decimal':
      return <NumberField {...common} type="float" />

    case 'monetary':
    case 'money':
      return <MoneyField {...common} currency={fieldDef.currency} />

    case 'text':
    case 'html':
    case 'json':
    case 'jsonb':
      return <TextField {...common} rows={fieldDef.rows} placeholder={fieldDef.placeholder} />

    case 'date':
      return <DateField {...common} placeholder={fieldDef.placeholder} />

    case 'datetime':
      return <DateField {...common} includeTime placeholder={fieldDef.placeholder} />

    case 'selection':
      return <SelectionField {...common} options={fieldDef.selection} placeholder={fieldDef.placeholder} />

    case 'many2one':
    case 'relation':
      return <Many2OneField {...common} relation={fieldDef.relation} placeholder={fieldDef.placeholder} />

    case 'email':
      return <EmailField {...common} placeholder={fieldDef.placeholder} />

    case 'phone':
      return <PhoneField {...common} placeholder={fieldDef.placeholder} />

    case 'url':
      return <UrlField {...common} placeholder={fieldDef.placeholder} />

    case 'password':
      return <PasswordField {...common} placeholder={fieldDef.placeholder} />

    // Default: string-like fields (string, char, slug, uuid, color, etc.)
    default:
      return <StringField {...common} placeholder={fieldDef.placeholder} maxLength={fieldDef.length} />
  }
}
