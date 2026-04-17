import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { X, Plus, Loader2, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Many2ManyTagsWidgetProps {
  name: string
  label: string
  required?: boolean
  value?: string[] | string
  onChange?: (value: string[]) => void
  readonly?: boolean
  token?: string
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
}

function modelToEndpoint(relation: string): string {
  if (!relation) return relation
  if (relation === relation.toLowerCase()) return relation
  const name = relation.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '')
  if (name.endsWith('y') && !['ay', 'ey', 'oy', 'uy'].some(s => name.endsWith(s))) {
    return name.slice(0, -1) + 'ies'
  }
  if (['s', 'x', 'z'].some(s => name.endsWith(s)) || name.endsWith('ch') || name.endsWith('sh')) {
    return name + 'es'
  }
  return name + 's'
}

const Many2ManyTagsWidget: React.FC<Many2ManyTagsWidgetProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  token,
  fieldDef,
}) => {
  const [options, setOptions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const relation = fieldDef?.relation || ''
  const displayField = fieldDef?.displayField || 'name'
  const secondaryField = fieldDef?.secondaryField || ''

  // Normalize value to string array
  const ids: string[] = useMemo(() => {
    if (Array.isArray(value)) return value.filter(Boolean)
    if (typeof value === 'string' && value) {
      try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : [] }
      catch { return [] }
    }
    return []
  }, [value])

  // Build query params from domain filter (e.g., [['status', '=', 'active']] → &status=active)
  const domain = fieldDef?.domain as [string, string, any][] | undefined

  // Fetch options from the related table with domain filter
  useEffect(() => {
    if (!relation) return
    const endpoint = modelToEndpoint(relation)
    const params = new URLSearchParams({ limit: '200' })
    if (domain) {
      for (const [field, , val] of domain) {
        params.set(field, String(val))
      }
    }
    setLoading(true)
    fetch(`/api/data/${endpoint}?${params}`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
    })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(result => setOptions(result.data || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [relation, token, domain])

  const getDisplay = useCallback((opt: any) => {
    return opt[displayField] || opt.displayName || opt.name || opt.title || opt.code || opt.id
  }, [displayField])

  const getSecondary = useCallback((opt: any) => {
    if (!secondaryField) return ''
    return opt[secondaryField] || ''
  }, [secondaryField])

  // Map of id → option for quick lookup
  const optionMap = useMemo(() => {
    const map = new Map<string, any>()
    for (const opt of options) map.set(opt.id, opt)
    return map
  }, [options])

  // Options not yet selected
  const availableOptions = useMemo(() => {
    const selected = new Set(ids)
    return options.filter(o => !selected.has(o.id))
  }, [options, ids])

  const handleAdd = useCallback((id: string) => {
    if (!ids.includes(id)) {
      onChange?.([...ids, id])
    }
    setOpen(false)
  }, [ids, onChange])

  const handleRemove = useCallback((id: string) => {
    onChange?.(ids.filter(i => i !== id))
  }, [ids, onChange])

  // Readonly
  if (readonly) {
    if (!ids.length) {
      return (
        <div className="space-y-2">
          <Label>{label}</Label>
          <p className="text-sm text-muted-foreground">None</p>
        </div>
      )
    }
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <div className="flex flex-wrap gap-2">
          {ids.map(id => {
            const opt = optionMap.get(id)
            const text = opt ? getDisplay(opt) : id
            const secondary = opt ? getSecondary(opt) : ''
            return (
              <Badge key={id} variant="secondary" className="text-sm py-1 px-3">
                {text}
                {secondary && <span className="text-muted-foreground ms-1.5 text-xs">({secondary})</span>}
              </Badge>
            )
          })}
        </div>
      </div>
    )
  }

  // Editable
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
        <span className="text-muted-foreground ms-2 text-xs font-normal">
          {ids.length} selected
        </span>
      </Label>

      {/* Selected tags */}
      <div className="flex flex-wrap gap-2 min-h-[32px]">
        {ids.map(id => {
          const opt = optionMap.get(id)
          const text = opt ? getDisplay(opt) : id
          const secondary = opt ? getSecondary(opt) : ''
          return (
            <Badge key={id} variant="secondary" className="text-sm py-1 ps-3 pe-1.5 gap-1">
              {text}
              {secondary && <span className="text-muted-foreground text-xs">({secondary})</span>}
              <button
                type="button"
                onClick={() => handleRemove(id)}
                className="ms-1 rounded-full hover:bg-muted p-0.5 transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )
        })}

        {/* Add button with dropdown */}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-xs"
              disabled={loading || availableOptions.length === 0}
            >
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Plus className="h-3 w-3" />
              )}
              Add
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0 z-[60]" align="start">
            <Command>
              <CommandInput placeholder={`Search ${label.toLowerCase()}...`} />
              <CommandList>
                <CommandEmpty>No results found.</CommandEmpty>
                <CommandGroup>
                  {availableOptions.map(opt => {
                    const text = getDisplay(opt)
                    const secondary = getSecondary(opt)
                    return (
                      <CommandItem
                        key={opt.id}
                        value={`${text} ${secondary}`}
                        onSelect={() => handleAdd(opt.id)}
                        className="gap-2"
                      >
                        <span>{text}</span>
                        {secondary && (
                          <span className="text-muted-foreground text-xs">({secondary})</span>
                        )}
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}

export default Many2ManyTagsWidget
