import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface SchemaField {
  type: string
  label?: string
  options?: string[]
  items?: Record<string, string>
  min?: number
  max?: number
}

interface PropertyEditorProps {
  schema: Record<string, SchemaField>
  props: Record<string, any>
  onChange: (key: string, value: any) => void
  readonly?: boolean
}

export const PropertyEditor: React.FC<PropertyEditorProps> = ({ schema, props, onChange, readonly }) => {
  const { t } = useTranslation()
  if (!schema || Object.keys(schema).length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <p className="text-xs text-muted-foreground text-center">
          {t('base.page_builder.no_properties')}
        </p>
      </div>
    )
  }

  // Separate array fields from simple fields
  const simpleFields: [string, SchemaField][] = []
  const arrayFields: [string, SchemaField][] = []

  for (const [key, field] of Object.entries(schema)) {
    if ((field as SchemaField).type === 'array') {
      arrayFields.push([key, field as SchemaField])
    } else {
      simpleFields.push([key, field as SchemaField])
    }
  }

  const renderField = (key: string, field: SchemaField) => {
    const value = props[key]
    const label = field.label || key

    switch (field.type) {
      case 'string':
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[11px] font-medium text-gray-500">{label}</Label>
            <Input
              value={value || ''}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={readonly}
              className="h-8 text-sm border-gray-200 focus:border-blue-400 focus:ring-blue-400/20"
            />
          </div>
        )

      case 'number':
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[11px] font-medium text-gray-500">{label}</Label>
            <Input
              type="number"
              value={value ?? ''}
              min={field.min}
              max={field.max}
              onChange={(e) => onChange(key, Number(e.target.value))}
              disabled={readonly}
              className="h-8 text-sm border-gray-200"
            />
          </div>
        )

      case 'boolean':
        return (
          <div key={key} className="flex items-center justify-between py-1.5">
            <Label className="text-[11px] font-medium text-gray-500">{label}</Label>
            <Switch
              checked={!!value}
              onCheckedChange={(v) => onChange(key, v)}
              disabled={readonly}
            />
          </div>
        )

      case 'select':
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[11px] font-medium text-gray-500">{label}</Label>
            <select
              value={value || ''}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={readonly}
              className="flex h-8 w-full rounded-md border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400/20"
            >
              {(field.options || []).map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        )

      case 'richtext':
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[11px] font-medium text-gray-500">{label}</Label>
            <Textarea
              value={value || ''}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={readonly}
              rows={4}
              className="text-sm border-gray-200"
            />
          </div>
        )

      default:
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[11px] font-medium text-gray-500">{label}</Label>
            <Input
              value={typeof value === 'object' ? JSON.stringify(value) : (value || '')}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={readonly}
              className="h-8 text-sm border-gray-200"
            />
          </div>
        )
    }
  }

  const renderArrayField = (key: string, field: SchemaField) => {
    const value = props[key]
    const items: any[] = Array.isArray(value) ? value : []
    const itemSchema = field.items || {}
    const subFields = Object.keys(itemSchema)

    const addItem = () => {
      const newItem: Record<string, string> = {}
      for (const f of subFields) newItem[f] = ''
      onChange(key, [...items, newItem])
    }

    const removeItem = (idx: number) => {
      onChange(key, items.filter((_, i) => i !== idx))
    }

    const updateItem = (idx: number, subKey: string, val: string) => {
      const updated = items.map((item, i) =>
        i === idx ? { ...item, [subKey]: val } : item
      )
      onChange(key, updated)
    }

    return (
      <div key={key}>
        <Separator className="my-3" />
        <div className="flex items-center justify-between mb-2">
          <Label className="text-[11px] font-semibold text-gray-700 uppercase tracking-wider">
            {field.label || key}
          </Label>
          {!readonly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 px-2 text-[10px] border-blue-200 text-blue-600 hover:bg-blue-50"
              onClick={addItem}
            >
              <Plus className="h-3 w-3 me-0.5" />Add
            </Button>
          )}
        </div>
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-gray-200 bg-gray-50/50 p-2.5 space-y-1.5 relative group/item">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-medium text-gray-400">#{idx + 1}</span>
                {!readonly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-5 w-5 p-0 text-gray-400 hover:text-red-500 opacity-0 group-hover/item:opacity-100 transition-opacity"
                    onClick={() => removeItem(idx)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
              {subFields.map((subKey) => (
                <div key={subKey} className="space-y-0.5">
                  <Label className="text-[10px] text-gray-400 capitalize">{subKey}</Label>
                  <Input
                    value={item[subKey] || ''}
                    onChange={(e) => updateItem(idx, subKey, e.target.value)}
                    disabled={readonly}
                    className="h-7 text-xs border-gray-200"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="flex-1">
      <div className="p-4">
        {/* Settings section header */}
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-3">{t('base.page_builder.settings')}</p>

        {/* Simple fields */}
        <div className="space-y-3">
          {simpleFields.map(([key, field]) => renderField(key, field))}
        </div>

        {/* Array fields */}
        {arrayFields.map(([key, field]) => renderArrayField(key, field))}
      </div>
    </ScrollArea>
  )
}
