import React from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ExternalLink, Globe } from 'lucide-react'

interface WebsiteLinkProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  placeholder?: string
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
}

/**
 * Website Link widget — lives in modules/website/, auto-discovered by the registry.
 *
 * Reads `websiteUrl` directly from the model field (set by WebProject model logic).
 * Inherits UrlField input pattern for editable mode, shows a globe + open button in view mode.
 *
 * Convention: filename "website_link.tsx" → widget name "website_link"
 * Usage in view def: { type: 'string', widget: 'website_link', string: 'Website URL' }
 */
const WebsiteLinkWidget: React.FC<WebsiteLinkProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  placeholder,
}) => {
  // value comes directly from formData.websiteUrl — computed by the model
  const websiteUrl = value || ''

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>

      {/* Editable URL input (inherits UrlField pattern) */}
      {!readonly && (
        <div className="flex gap-2">
          <Input
            id={name}
            name={name}
            type="url"
            value={websiteUrl}
            onChange={e => onChange?.(e.target.value)}
            required={required}
            placeholder={placeholder || 'https://example.com'}
            className="flex-1"
          />
          {websiteUrl && (
            <Button type="button" variant="outline" size="icon" asChild>
              <a href={websiteUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          )}
        </div>
      )}

      {/* Read-only display with globe icon + open button */}
      {readonly && websiteUrl && (
        <div className="flex items-center gap-3 rounded-md border border-input bg-muted/30 px-3 py-2">
          <Globe className="h-4 w-4 shrink-0 text-primary" />
          <span className="flex-1 truncate text-sm font-medium text-foreground">
            {websiteUrl}
          </span>
          <Button type="button" variant="outline" size="sm" asChild>
            <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
          </Button>
        </div>
      )}

      {/* Empty state */}
      {readonly && !websiteUrl && (
        <div className="flex items-center gap-2 rounded-md border border-dashed border-muted-foreground/30 px-3 py-2">
          <Globe className="h-4 w-4 text-muted-foreground/50" />
          <span className="text-sm text-muted-foreground">
            Save the project to generate the website URL
          </span>
        </div>
      )}
    </div>
  )
}

export default WebsiteLinkWidget
