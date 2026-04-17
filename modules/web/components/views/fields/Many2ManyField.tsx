import React, { useEffect, useState } from 'react'
import { FieldLabel } from './FieldLabel'
import { Badge } from '@/components/ui/badge'
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select'

interface Many2ManyFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string[]
  onChange?: (value: string[]) => void
  readonly?: boolean
  relation?: string
  token?: string
}

export const Many2ManyField: React.FC<Many2ManyFieldProps> = ({
  name,
  label,
  required = false,
  value = [],
  onChange,
  readonly = false,
  relation,
  token,
  help,
}) => {
  const [options, setOptions] = useState<MultiSelectOption[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!relation) return

    setLoading(true)
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers['Authorization'] = `Bearer ${token}`

    fetch(`/api/v1/${relation}?limit=200`, { headers })
      .then(res => res.json())
      .then(data => {
        const records = data.data || data.records || data || []
        setOptions(
          records.map((r: Record<string, unknown>) => ({
            value: String(r.id),
            label: String(r.name || r.title || r.label || r.id),
          }))
        )
      })
      .catch(() => setOptions([]))
      .finally(() => setLoading(false))
  }, [relation, token])

  if (readonly) {
    const selectedLabels = value
      .map(v => options.find(o => o.value === v)?.label || v)
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center flex-wrap gap-1">
          {selectedLabels.length > 0
            ? selectedLabels.map((lbl, i) => <Badge key={i} variant="secondary">{lbl}</Badge>)
            : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <MultiSelect
        options={options}
        value={value}
        onChange={(v) => onChange?.(v)}
        disabled={readonly || loading}
        placeholder={loading ? 'Loading...' : 'Select...'}
      />
    </div>
  )
}
