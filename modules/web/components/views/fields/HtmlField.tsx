import React from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface HtmlFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  rows?: number
}

export const HtmlField: React.FC<HtmlFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  rows = 6
}) => {
  if (readonly) {
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <div
          className="rounded-md border bg-muted/50 p-3 prose prose-sm max-w-none min-h-[100px]"
          dangerouslySetInnerHTML={{ __html: value || '' }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
      <Tabs defaultValue="source" className="w-full">
        <TabsList className="h-8">
          <TabsTrigger value="source" className="text-xs">Source</TabsTrigger>
          <TabsTrigger value="preview" className="text-xs">Preview</TabsTrigger>
        </TabsList>
        <TabsContent value="source" className="mt-2">
          <Textarea
            id={name}
            name={name}
            value={value}
            onChange={e => onChange?.(e.target.value)}
            required={required}
            placeholder={placeholder || '<p>Enter HTML content...</p>'}
            rows={rows}
            className="font-mono text-sm"
          />
        </TabsContent>
        <TabsContent value="preview" className="mt-2">
          <div
            className="rounded-md border p-3 prose prose-sm max-w-none min-h-[100px]"
            dangerouslySetInnerHTML={{ __html: value || '<p class="text-muted-foreground">No content</p>' }}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
