import React, { useState, useEffect } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { FieldLabel } from './FieldLabel'
import { Badge } from '@/components/ui/badge'

interface JsonFieldProps {
  name: string
  label: string
  required?: boolean
  value?: any
  onChange?: (value: any) => void
  placeholder?: string
  readonly?: boolean
  rows?: number
}

export const JsonField: React.FC<JsonFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  rows = 6,
  help,
}) => {
  const [text, setText] = useState('')
  const [isValid, setIsValid] = useState(true)

  useEffect(() => {
    if (value !== undefined && value !== null) {
      setText(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
    }
  }, [value])

  const handleChange = (raw: string) => {
    setText(raw)
    try {
      const parsed = JSON.parse(raw)
      setIsValid(true)
      onChange?.(parsed)
    } catch {
      setIsValid(false)
    }
  }

  if (readonly) {
    const display = value != null ? JSON.stringify(value, null, 2) : null
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        {display
          ? <pre className="text-sm bg-muted/50 rounded-md p-3 overflow-auto max-h-48 font-mono">{display}</pre>
          : <div className="text-sm py-2 min-h-[2.25rem] flex items-center"><span className="text-muted-foreground">—</span></div>}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <FieldLabel htmlFor={name} label={label} required={required} help={help} />
        <Badge variant={isValid ? 'secondary' : 'destructive'} className="text-xs">
          {isValid ? 'Valid JSON' : 'Invalid JSON'}
        </Badge>
      </div>
      <Textarea
        id={name}
        name={name}
        value={text}
        onChange={e => handleChange(e.target.value)}
        required={required}
        placeholder={placeholder || '{\n  "key": "value"\n}'}
        readOnly={readonly}
        disabled={readonly}
        rows={rows}
        className="font-mono text-sm"
      />
    </div>
  )
}
