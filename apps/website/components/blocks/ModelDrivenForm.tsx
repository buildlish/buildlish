'use client'

import { useState } from 'react'
import type { ModelFieldDef } from '@/lib/api'

const ERP_API_URL = process.env.NEXT_PUBLIC_ERP_API_URL || 'http://localhost:3000'

// Maps BaseModel field types → HTML input types
function fieldTypeToInputType(fieldType: string): string {
  const map: Record<string, string> = {
    string: 'text', char: 'text', varchar: 'text', slug: 'text',
    text: 'textarea',
    email: 'email',
    url: 'url',
    phone: 'tel',
    password: 'password',
    integer: 'number', bigint: 'number', smallint: 'number', number: 'number',
    serial: 'number', bigserial: 'number',
    decimal: 'number', numeric: 'number', real: 'number', float: 'number',
    double: 'number', money: 'number',
    boolean: 'checkbox',
    date: 'date',
    time: 'time',
    timestamp: 'datetime-local', timestamptz: 'datetime-local', datetime: 'datetime-local',
    color: 'color',
    enum: 'select',
    json: 'json', jsonb: 'json',
    uuid: 'reference',
  }
  return map[fieldType] || 'text'
}

interface ModelDrivenFormProps {
  targetModel: string
  fields: Record<string, ModelFieldDef>
  referenceOptions: Record<string, { value: string; label: string }[]>
  // Control which fields show and in what order
  visibleFields?: string[]
  // Map form field names → model field names (for custom labels or aliasing)
  fieldMapping?: Record<string, string>
  // Pre-fill hidden defaults (e.g., status: 'new', companyId: 'xxx')
  hiddenDefaults?: Record<string, unknown>
  // Custom label overrides
  labelOverrides?: Record<string, string>
  buttonText: string
  successMessage: string
  successRedirect?: string
}

function ModelFieldInput({ name, field, value, options, onChange, error }: {
  name: string
  field: ModelFieldDef
  value: string
  options?: { value: string; label: string }[]
  onChange: (val: string) => void
  error?: string
}) {
  const inputType = fieldTypeToInputType(field.type)
  const baseClass = `w-full rounded-lg border px-4 py-3 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
    error ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
  }`

  // Textarea
  if (inputType === 'textarea') {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
        maxLength={field.maxLength}
        rows={4}
        className={baseClass}
      />
    )
  }

  // Checkbox
  if (inputType === 'checkbox') {
    return (
      <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          checked={value === 'true'}
          onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
          className="h-4 w-4 rounded text-blue-600 border-gray-300 focus:ring-blue-500"
        />
        {field.label}
      </label>
    )
  }

  // Select (enum fields)
  if (inputType === 'select' && field.options) {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} required={field.required} className={baseClass}>
        <option value="">Select {field.label}</option>
        {field.options.map((opt) => (
          <option key={opt} value={opt}>
            {opt.charAt(0).toUpperCase() + opt.slice(1).replace(/_/g, ' ')}
          </option>
        ))}
      </select>
    )
  }

  // Reference fields (foreign key → select from related model records)
  if ((inputType === 'reference' || field.reference) && options) {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} required={field.required} className={baseClass}>
        <option value="">Select {field.label}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    )
  }

  // JSON fields
  if (inputType === 'json') {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
        rows={6}
        placeholder='{"key": "value"}'
        className={`${baseClass} font-mono text-xs`}
      />
    )
  }

  // Number fields with step for decimals
  if (inputType === 'number') {
    const step = field.scale ? `0.${'0'.repeat(field.scale - 1)}1` : field.type === 'integer' ? '1' : 'any'
    return (
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
        step={step}
        className={baseClass}
      />
    )
  }

  // Default: text, email, url, tel, date, time, datetime-local, color, password
  return (
    <input
      type={inputType}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={field.required}
      maxLength={field.maxLength}
      className={baseClass}
    />
  )
}

export function ModelDrivenForm({
  targetModel,
  fields,
  referenceOptions,
  visibleFields,
  fieldMapping,
  hiddenDefaults,
  labelOverrides,
  buttonText,
  successMessage,
  successRedirect,
}: ModelDrivenFormProps) {
  // Determine which fields to render
  const fieldEntries = visibleFields
    ? visibleFields
        .map((name) => {
          const modelField = fieldMapping?.[name] || name
          return [name, fields[modelField]] as [string, ModelFieldDef | undefined]
        })
        .filter(([, def]) => def !== undefined) as [string, ModelFieldDef][]
    : Object.entries(fields).filter(([, def]) => !def.unique && def.type !== 'uuid')

  // Initialize form state
  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const [name, def] of fieldEntries) {
      const defaultVal = def.default
      initial[name] = defaultVal !== undefined ? String(defaultVal) : ''
    }
    return initial
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {}
    for (const [name, def] of fieldEntries) {
      const value = formData[name] || ''
      if (def.required && !value.trim()) {
        newErrors[name] = `${labelOverrides?.[name] || def.label} is required`
      }
      if (value && def.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        newErrors[name] = 'Please enter a valid email'
      }
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setStatus('submitting')

    try {
      // Build submission data: map form field names → model field names
      const submitData: Record<string, unknown> = { ...hiddenDefaults }
      for (const [name] of fieldEntries) {
        const modelField = fieldMapping?.[name] || name
        let value: unknown = formData[name]

        // Type coercion based on model field type
        const def = fields[modelField] || fields[name]
        if (def) {
          if (def.type === 'boolean') value = value === 'true'
          else if (['integer', 'smallint', 'bigint', 'number', 'serial', 'bigserial'].includes(def.type)) value = value ? parseInt(value as string) : null
          else if (['decimal', 'numeric', 'real', 'float', 'double', 'money'].includes(def.type)) value = value ? parseFloat(value as string) : null
          else if (['json', 'jsonb'].includes(def.type)) {
            try { value = value ? JSON.parse(value as string) : null } catch { value = null }
          }
          else if (value === '') value = null
        }

        submitData[modelField] = value
      }

      const res = await fetch(`${ERP_API_URL}/api/public/submit/${targetModel}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submitData),
      })

      if (res.ok) {
        setStatus('success')
        if (successRedirect && typeof window !== 'undefined') {
          window.location.href = successRedirect
        }
      } else {
        const err = await res.json().catch(() => null)
        console.error('Submit error:', err)
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }

  if (status === 'success' && !successRedirect) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-8 text-center">
        <svg className="mx-auto h-12 w-12 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="mt-4 text-lg font-medium text-green-800">{successMessage}</p>
        <button onClick={() => setStatus('idle')} className="mt-4 text-sm text-green-600 underline hover:text-green-800">
          Submit another
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {fieldEntries.map(([name, def]) => {
        const inputType = fieldTypeToInputType(def.type)
        const label = labelOverrides?.[name] || def.label

        if (inputType === 'checkbox') {
          return (
            <div key={name}>
              <ModelFieldInput
                name={name}
                field={{ ...def, label }}
                value={formData[name] || ''}
                options={referenceOptions[fieldMapping?.[name] || name]}
                onChange={(val) => setFormData((prev) => ({ ...prev, [name]: val }))}
                error={errors[name]}
              />
              {errors[name] && <p className="mt-1 text-xs text-red-500">{errors[name]}</p>}
            </div>
          )
        }

        return (
          <div key={name}>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {label}
              {def.required && <span className="ml-1 text-red-500">*</span>}
            </label>
            <ModelFieldInput
              name={name}
              field={def}
              value={formData[name] || ''}
              options={referenceOptions[fieldMapping?.[name] || name]}
              onChange={(val) => setFormData((prev) => ({ ...prev, [name]: val }))}
              error={errors[name]}
            />
            {errors[name] && <p className="mt-1 text-xs text-red-500">{errors[name]}</p>}
          </div>
        )
      })}

      {status === 'error' && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
          Something went wrong. Please try again.
        </div>
      )}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="w-full rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === 'submitting' ? 'Submitting...' : buttonText}
      </button>
    </form>
  )
}
