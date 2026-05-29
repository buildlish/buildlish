/**
 * FieldError — inline error display below any field. Reads from
 * FormValidationContext, so the field component itself stays oblivious
 * to validation state.
 *
 * Hidden until the user attempts to submit at least once (or until
 * the parent forces it via `force`). This is the "don't yell while
 * I'm still typing" rule.
 *
 * Pairs with `<input aria-invalid="…" aria-describedby="<name>-error">`
 * so screen readers announce the error.
 */

import React from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFormValidation } from './FormValidationContext'

export interface FieldErrorProps {
  /** Field name — must match the schema key the FormValidationProvider
   *  knows about. */
  name: string
  /** Force render even if the form hasn't been submitted yet. Useful
   *  for cases where the parent runs validation on blur. */
  force?: boolean
  className?: string
}

export const FieldError: React.FC<FieldErrorProps> = ({ name, force, className }) => {
  const api = useFormValidation()
  if (!api) return null
  const list = api.errors[name]
  if (!list || list.length === 0) return null
  // Only show after first submit, unless the caller forces it (e.g.
  // a blur handler that's actively reporting trouble).
  if (!force && !api.submitAttempted) return null

  return (
    <p
      id={`${name}-error`}
      role="alert"
      className={cn('mt-1.5 flex items-start gap-1.5 text-xs text-destructive', className)}
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-px" />
      <span className="flex-1">{list.join(' ')}</span>
    </p>
  )
}

/** Convenience hook — pulls the error list for a field. Useful for
 *  field components that want to style themselves invalid (ring, etc.)
 *  without rendering the error text inline. */
export function useFieldErrors(name: string): string[] {
  const api = useFormValidation()
  if (!api || !api.submitAttempted) return []
  return api.errors[name] || []
}
