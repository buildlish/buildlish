import React, { useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Layers, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'

interface GroupBySelectorProps {
  fields: Record<string, { string?: string; type?: string }>
  value: string | null
  onChange: (field: string | null) => void
}

const GROUPABLE_TYPES = [
  'selection', 'enum', 'many2one', 'relation', 'boolean', 'date',
  'string', 'char', 'varchar',
]

export const GroupBySelector: React.FC<GroupBySelectorProps> = ({
  fields,
  value,
  onChange,
}) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const groupableFields = Object.entries(fields)
    .filter(([, def]) => GROUPABLE_TYPES.includes(def.type || ''))
    .map(([name, def]) => ({ name, label: def.string || name }))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5">
          <Layers className="h-3.5 w-3.5" />
          {t('base.group.group_by') || 'Group'}
          {value && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ms-1">
              {fields[value]?.string || value}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="end">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('base.group.group_by') || 'Group by'}
            </h4>
            {value && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs px-2"
                onClick={() => { onChange(null); setOpen(false) }}
              >
                <X className="h-3 w-3" />
                {t('base.action.clear') || 'Clear'}
              </Button>
            )}
          </div>

          {groupableFields.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2 text-center">
              {t('base.group.no_fields') || 'No groupable fields'}
            </p>
          ) : (
            <div className="space-y-0.5">
              {groupableFields.map(f => (
                <button
                  key={f.name}
                  className={`w-full text-start px-2 py-1.5 rounded-md text-xs transition-colors ${
                    value === f.name
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted text-foreground'
                  }`}
                  onClick={() => {
                    onChange(value === f.name ? null : f.name)
                    setOpen(false)
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ── Group By Row Renderer ──────────────────────────────────────────

interface GroupedData {
  key: string
  label: string
  count: number
  items: any[]
}

export function groupDataBy(
  data: any[],
  field: string,
  fieldDef: any
): GroupedData[] {
  const groups = new Map<string, any[]>()

  for (const item of data) {
    let rawValue = item[field]
    let groupKey: string

    if (rawValue === null || rawValue === undefined) {
      groupKey = '__null__'
    } else if (typeof rawValue === 'object' && rawValue.name) {
      groupKey = rawValue.id || rawValue.name
    } else if (typeof rawValue === 'boolean') {
      groupKey = rawValue ? 'true' : 'false'
    } else {
      groupKey = String(rawValue)
    }

    if (!groups.has(groupKey)) {
      groups.set(groupKey, [])
    }
    groups.get(groupKey)!.push(item)
  }

  return Array.from(groups.entries()).map(([key, items]) => {
    let label = key

    // Resolve display label
    if (key === '__null__') {
      label = 'Unset'
    } else if (fieldDef?.type === 'boolean') {
      label = key === 'true' ? 'Yes' : 'No'
    } else if (fieldDef?.type === 'selection' || fieldDef?.type === 'enum') {
      const option = fieldDef.selection?.find((s: any[]) => String(s[0]) === key)
      if (option) label = option[1]
    } else if (typeof items[0]?.[field] === 'object' && items[0][field]?.name) {
      label = items[0][field].name
    }

    return { key, label, count: items.length, items }
  })
}
