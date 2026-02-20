import React, { useEffect, useState } from 'react'
import { Label } from '@/components/ui/label'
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
  token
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

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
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
