import React, { useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowUpDown, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

export interface SortRule {
  field: string
  direction: 'asc' | 'desc'
}

interface SortBuilderProps {
  fields: Record<string, { string?: string; type?: string }>
  value: SortRule[]
  onChange: (rules: SortRule[]) => void
}

export const SortBuilder: React.FC<SortBuilderProps> = ({
  fields,
  value,
  onChange,
}) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const availableFields = Object.entries(fields)
    .filter(([name]) => !value.some(r => r.field === name))
    .map(([name, def]) => ({ name, label: def.string || name }))

  const addRule = (field: string) => {
    onChange([...value, { field, direction: 'asc' }])
  }

  const removeRule = (index: number) => {
    onChange(value.filter((_, i) => i !== index))
  }

  const toggleDirection = (index: number) => {
    const updated = [...value]
    const rule = updated[index]
    if (!rule) return
    updated[index] = {
      ...rule,
      direction: rule.direction === 'asc' ? 'desc' : 'asc',
    }
    onChange(updated)
  }

  const moveRule = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return
    const updated = [...value]
    const moved = updated.splice(from, 1)[0]!
    updated.splice(to, 0, moved)
    onChange(updated)
  }

  const clearAll = () => onChange([])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5">
          <ArrowUpDown className="h-3.5 w-3.5" />
          {t('base.sort.sort') || 'Sort'}
          {value.length > 0 && (
            <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {value.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('base.sort.sort_by') || 'Sort by'}
            </h4>
            {value.length > 0 && (
              <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={clearAll}>
                {t('base.action.clear') || 'Clear'}
              </Button>
            )}
          </div>

          {value.length === 0 && (
            <p className="text-xs text-muted-foreground py-2 text-center">
              {t('base.sort.no_sort') || 'No sort applied'}
            </p>
          )}

          {value.map((rule, index) => {
            const fieldDef = fields[rule.field]
            return (
              <div
                key={rule.field}
                className="flex items-center gap-1.5 rounded-md border bg-card p-1.5"
              >
                <div className="flex flex-col gap-0.5">
                  <button
                    className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                    onClick={() => moveRule(index, index - 1)}
                    disabled={index === 0}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                    onClick={() => moveRule(index, index + 1)}
                    disabled={index === value.length - 1}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
                <span className="text-xs font-medium flex-1 truncate">
                  {fieldDef?.string || rule.field}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs gap-1"
                  onClick={() => toggleDirection(index)}
                >
                  {rule.direction === 'asc' ? (
                    <>
                      <ArrowUp className="h-3 w-3" />
                      {t('base.sort.asc') || 'A→Z'}
                    </>
                  ) : (
                    <>
                      <ArrowDown className="h-3 w-3" />
                      {t('base.sort.desc') || 'Z→A'}
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => removeRule(index)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            )
          })}

          {availableFields.length > 0 && (
            <Select onValueChange={addRule}>
              <SelectTrigger className="h-8 text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Plus className="h-3 w-3" />
                  <SelectValue placeholder={t('base.sort.add_sort') || 'Add sort rule...'} />
                </div>
              </SelectTrigger>
              <SelectContent>
                {availableFields.map(f => (
                  <SelectItem key={f.name} value={f.name} className="text-xs">
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
