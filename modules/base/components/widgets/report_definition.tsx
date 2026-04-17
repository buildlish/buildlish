import React, { useCallback, useEffect, useState } from 'react'
import { ReportDefinitionField } from '@/components/views/designer/ReportDefinitionField'

interface ReportDefinitionWidgetProps {
  name: string
  label: string
  required?: boolean
  value?: any
  onChange?: (value: any) => void
  readonly?: boolean
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
  token?: string
}

export default function ReportDefinitionWidget({
  value,
  onChange,
  readonly,
  formData,
  fieldDef,
  token,
}: ReportDefinitionWidgetProps) {
  const [modelFields, setModelFields] = useState<{ name: string; type: string; label?: string }[]>([])

  // Fetch model schema for data binding picker
  useEffect(() => {
    const model = formData?.model
    if (!model || !token) return

    fetch(`/api/v1/${model}/schema`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.fields) {
          setModelFields(
            Object.entries(data.fields).map(([name, def]: [string, any]) => ({
              name,
              type: def.type,
              label: def.string || name,
            }))
          )
        }
      })
      .catch(() => {})
  }, [formData?.model, token])

  const handleChange = useCallback((newValue: any) => {
    onChange?.(newValue)
  }, [onChange])

  // Parse value if it's a string
  let parsedValue = value
  if (typeof value === 'string') {
    try { parsedValue = JSON.parse(value) } catch { parsedValue = value }
  }

  if (readonly) {
    return (
      <div className="text-sm text-muted-foreground border rounded-lg p-3">
        <pre className="overflow-auto max-h-[200px] text-xs">
          {typeof parsedValue === 'object' ? JSON.stringify(parsedValue, null, 2) : String(parsedValue || '')}
        </pre>
      </div>
    )
  }

  return (
    <ReportDefinitionField
      value={parsedValue}
      onChange={handleChange}
      formData={formData}
      fieldDef={fieldDef}
      modelFields={modelFields}
    />
  )
}
