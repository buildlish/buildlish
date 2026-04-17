import React from 'react'
import { FieldLabel } from './FieldLabel'
import { PasswordInput } from '@/components/ui/password-input'
import { Lock, ShieldCheck } from 'lucide-react'

interface PasswordFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  help?: string
}

/** Detect bcrypt / argon2 hashes that should never be displayed */
function isHash(v?: string): boolean {
  if (!v) return false
  return v.startsWith('$2') || v.startsWith('$argon2')
}

export const PasswordField: React.FC<PasswordFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  help,
}) => {
  // Readonly or hash value — show masked indicator, never the hash
  if (readonly || isHash(value)) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-2">
          {value ? (
            <>
              <ShieldCheck className="h-4 w-4 text-green-500" />
              <span className="text-muted-foreground">Password is set</span>
              <span className="text-muted-foreground/50">••••••••</span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">No password set</span>
            </>
          )}
        </div>
      </div>
    )
  }

  // Editable (new record, no hash yet)
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <PasswordInput
        id={name}
        name={name}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder || 'Enter password'}
        readOnly={readonly}
        disabled={readonly}
      />
    </div>
  )
}
