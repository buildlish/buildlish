import React, { useState } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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
}) => {
  const [translateOpen, setTranslateOpen] = useState(false)

  return (
    <div className="space-y-2">
      <Label htmlFor={name} className="flex items-center gap-1.5">
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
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
      </Label>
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
