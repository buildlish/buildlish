import React, { useState } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { Languages } from 'lucide-react'
import { TranslationEditor } from './TranslationEditor'

interface TextFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  rows?: number
  translate?: boolean
  translations?: Record<string, string>
  onTranslationsSave?: (translations: Record<string, string>) => void
  token?: string
  help?: string
}

export const TextField: React.FC<TextFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  rows = 3,
  translate = false,
  translations,
  onTranslationsSave,
  token,
  help,
}) => {
  const [translateOpen, setTranslateOpen] = useState(false)

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] whitespace-pre-wrap">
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
      <Textarea
        id={name}
        name={name}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder}
        readOnly={readonly}
        disabled={readonly}
        rows={rows}
      />
      {translate && token && (
        <TranslationEditor
          open={translateOpen}
          onOpenChange={setTranslateOpen}
          fieldName={name}
          fieldLabel={label}
          translations={translations || {}}
          onSave={(trans) => onTranslationsSave?.(trans)}
          multiline
          token={token}
        />
      )}
    </div>
  )
}
