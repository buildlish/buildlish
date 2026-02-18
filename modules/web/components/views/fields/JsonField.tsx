import React, { useState, useEffect } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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
  rows = 6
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

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ms-1">*</span>}
        </Label>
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
