import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ExternalLink } from 'lucide-react'

interface UrlFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
}

export const UrlField: React.FC<UrlFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false
}) => {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
      <div className="flex gap-2">
        <Input
          id={name}
          name={name}
          type="url"
          value={value}
          onChange={e => onChange?.(e.target.value)}
          required={required}
          placeholder={placeholder || 'https://example.com'}
          readOnly={readonly}
          disabled={readonly}
          className="flex-1"
        />
        {value && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            asChild
          >
            <a href={value} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        )}
      </div>
    </div>
  )
}
