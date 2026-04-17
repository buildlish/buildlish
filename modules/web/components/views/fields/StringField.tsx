import React, { useState } from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { Languages } from 'lucide-react'
import { TranslationEditor } from './TranslationEditor'

interface StringFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  maxLength?: number
  help?: string
  translate?: boolean
  translations?: Record<string, string>
  onTranslationsSave?: (translations: Record<string, string>) => void
  token?: string
}

export const StringField: React.FC<StringFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  maxLength,
  help,
  translate = false,
  translations,
  onTranslationsSave,
  token,
}) => {
  const [translateOpen, setTranslateOpen] = useState(false)

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {value || <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help}>
        {translate && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-5 w-5 text-muted-foreground hover:text-primary"
            onClick={() => setTranslateOpen(true)}
            title="Translate"
          >
            <Languages className="h-3.5 w-3.5" />
          </Button>
        )}
      </FieldLabel>
      <Input
        id={name}
        name={name}
        type="text"
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder}
        readOnly={readonly}
        maxLength={maxLength}
        disabled={readonly}
      />
      {translate && token && (
        <TranslationEditor
          open={translateOpen}
          onOpenChange={setTranslateOpen}
          fieldName={name}
          fieldLabel={label}
          translations={translations || {}}
          onSave={(trans) => onTranslationsSave?.(trans)}
          token={token}
        />
      )}
    </div>
  )
}
