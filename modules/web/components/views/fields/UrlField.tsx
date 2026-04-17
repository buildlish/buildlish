import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'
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
  help?: string
}

export const UrlField: React.FC<UrlFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  help,
}) => {
  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-1">
          {value
            ? <>
                <a href={value} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{value}</a>
                <ExternalLink className="h-3 w-3 text-muted-foreground" />
              </>
            : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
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
