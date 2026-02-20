'use client'

import { useState } from 'react'
import type { FormFieldDef } from '@/lib/api'

const ERP_API_URL = process.env.NEXT_PUBLIC_ERP_API_URL || 'http://localhost:3000'

interface DynamicFormProps {
  formId: string
  fields: FormFieldDef[]
  buttonText: string
  successMessage: string
  companyId?: string
}

function FieldInput({ field, value, onChange, error }: {
  field: FormFieldDef
  value: string
  onChange: (val: string) => void
  error?: string
}) {
  const baseClass = `w-full rounded-lg border px-4 py-3 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
    error ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
  }`

  switch (field.type) {
    case 'textarea':
      return (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          required={field.required}
          rows={4}
          minLength={field.validation?.minLength}
          maxLength={field.validation?.maxLength}
          className={baseClass}
        />
      )

    case 'select':
      return (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          className={baseClass}
        >
          <option value="">{field.placeholder || `Select ${field.label}`}</option>
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      )

    case 'radio':
      return (
        <div className="flex flex-wrap gap-4">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="radio"
                name={field.name}
                value={opt.value}
                checked={value === opt.value}
                onChange={(e) => onChange(e.target.value)}
                required={field.required}
                className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
              />
              {opt.label}
            </label>
          ))}
        </div>
      )

    case 'checkbox':
      return (
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={value === 'true'}
            onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
            className="h-4 w-4 rounded text-blue-600 border-gray-300 focus:ring-blue-500"
          />
          {field.placeholder || field.label}
        </label>
      )

    case 'hidden':
      return <input type="hidden" name={field.name} value={value || field.defaultValue || ''} />

    default:
      return (
        <input
          type={field.type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          required={field.required}
          min={field.validation?.min}
          max={field.validation?.max}
          minLength={field.validation?.minLength}
          maxLength={field.validation?.maxLength}
          pattern={field.validation?.pattern}
          className={baseClass}
        />
      )
  }
}

export function DynamicForm({ formId, fields, buttonText, successMessage, companyId }: DynamicFormProps) {
  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const field of fields) {
      initial[field.name] = field.defaultValue || ''
    }
    return initial
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {}

    for (const field of fields) {
      const value = formData[field.name] || ''

      if (field.required && !value.trim()) {
        newErrors[field.name] = `${field.label} is required`
        continue
      }

      if (value && field.validation) {
        if (field.validation.minLength && value.length < field.validation.minLength) {
          newErrors[field.name] = `${field.label} must be at least ${field.validation.minLength} characters`
        }
        if (field.validation.maxLength && value.length > field.validation.maxLength) {
          newErrors[field.name] = `${field.label} must be at most ${field.validation.maxLength} characters`
        }
        if (field.validation.pattern && !new RegExp(field.validation.pattern).test(value)) {
          newErrors[field.name] = `${field.label} format is invalid`
        }
      }

      if (value && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        newErrors[field.name] = 'Please enter a valid email address'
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
      const res = await fetch(`${ERP_API_URL}/api/data/WebFormSubmission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId,
          data: formData,
          status: 'new',
          companyId: companyId || undefined,
          referrer: typeof window !== 'undefined' ? window.location.href : undefined,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
        }),
      })

      if (res.ok) {
        setStatus('success')
        setFormData(() => {
          const reset: Record<string, string> = {}
          for (const field of fields) {
            reset[field.name] = field.defaultValue || ''
          }
          return reset
        })
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-8 text-center">
        <svg className="mx-auto h-12 w-12 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="mt-4 text-lg font-medium text-green-800">{successMessage}</p>
        <button
          onClick={() => setStatus('idle')}
          className="mt-4 text-sm text-green-600 underline hover:text-green-800"
        >
          Submit another response
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {fields
        .filter((f) => f.type !== 'hidden')
        .map((field) => (
          <div key={field.name}>
            {field.type !== 'checkbox' && (
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                {field.label}
                {field.required && <span className="ml-1 text-red-500">*</span>}
              </label>
            )}
            <FieldInput
              field={field}
              value={formData[field.name] || ''}
              onChange={(val) => setFormData((prev) => ({ ...prev, [field.name]: val }))}
              error={errors[field.name]}
            />
            {errors[field.name] && (
              <p className="mt-1 text-xs text-red-500">{errors[field.name]}</p>
            )}
          </div>
        ))}

      {/* Hidden fields */}
      {fields
        .filter((f) => f.type === 'hidden')
        .map((field) => (
          <input key={field.name} type="hidden" name={field.name} value={formData[field.name] || field.defaultValue || ''} />
        ))}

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
