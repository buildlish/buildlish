/**
 * FormValidationContext — central error state for any form.
 *
 * Wrap a form (or any component subtree that renders fields) with
 * <FormValidationProvider>. Fields render <FieldError name="..." />
 * inline; the provider's submit gate runs validators, blocks save when
 * anything fails, and merges server-side ApiValidationError details
 * onto the same error map.
 *
 * Why a context instead of prop drilling:
 *  - Fields don't know they're being validated — they just render
 *    their inputs.
 *  - The submit button stays generic — it reads `submitting` /
 *    `hasErrors` from this context, not from a parent.
 *  - Server errors land in the same shape as client errors, so the
 *    inline UI works for both.
 */

import React, {
  createContext, useCallback, useContext, useMemo, useRef, useState,
} from 'react'
import {
  validateField as runValidateField,
  validateForm as runValidateForm,
  hasErrors as anyErrors,
  type FieldDef,
} from './validators'

export type ErrorMap = Record<string, string[]>

export interface FormValidationApi {
  /** Current error map. Field name → list of messages (already user-friendly). */
  errors: ErrorMap
  /** True while a submit handler is running. Use to disable Save buttons. */
  submitting: boolean
  /** Has at least one field-level error right now. */
  hasErrors: boolean
  /** Validate one field on the fly (used on blur). Returns the errors
   *  it found so the caller can react synchronously. */
  validateField: (name: string, value: any) => string[]
  /** Validate the whole form and write the result into context. */
  validateAll: (formData: Record<string, any>) => ErrorMap
  /** Run a submit handler with validation in front. If validation
   *  fails the handler doesn't run and the promise resolves with
   *  `false`. If the handler throws an object with `.fieldErrors`
   *  those are merged into the error map and the promise resolves
   *  with `false`. Otherwise resolves with the handler's return
   *  value. */
  submit: <T>(
    formData: Record<string, any>,
    handler: () => Promise<T> | T,
  ) => Promise<T | false>
  /** Wipe all errors (e.g. when the user starts editing again). */
  clear: () => void
  /** Set a single field's errors (used by server-error merging). */
  setFieldError: (name: string, errs: string[]) => void
  /** Was the form submission attempted at least once? Field errors
   *  hide until the first submit attempt, so users aren't yelled at
   *  while still typing. */
  submitAttempted: boolean
}

const Ctx = createContext<FormValidationApi | null>(null)

export interface FormValidationProviderProps {
  /** Field map — same shape used by FormView / Wizard auto-form / dialogs. */
  schema: Record<string, FieldDef>
  /** Optional ref handle — when set, the provider writes its api into
   *  the ref on every render so a sibling/parent component (e.g. the
   *  form's submit handler) can call `submit` / `validateAll` without
   *  living inside the provider's subtree. */
  apiRef?: React.RefObject<FormValidationApi | null>
  children: React.ReactNode
}

export const FormValidationProvider: React.FC<FormValidationProviderProps> = ({
  schema, apiRef, children,
}) => {
  const [errors, setErrors] = useState<ErrorMap>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitAttempted, setSubmitAttempted] = useState(false)
  // Schema ref so the validators always see the latest field definitions
  // even when the parent re-renders with a new map.
  const schemaRef = useRef(schema)
  schemaRef.current = schema

  const validateField = useCallback((name: string, value: any): string[] => {
    const def = schemaRef.current[name]
    if (!def) return []
    const errs = runValidateField(name, value, def)
    setErrors((prev) => {
      const next = { ...prev }
      if (errs.length) next[name] = errs
      else delete next[name]
      return next
    })
    return errs
  }, [])

  const validateAll = useCallback((formData: Record<string, any>): ErrorMap => {
    const result = runValidateForm(formData, schemaRef.current)
    setErrors(result)
    return result
  }, [])

  const submit = useCallback(async <T,>(
    formData: Record<string, any>,
    handler: () => Promise<T> | T,
  ): Promise<T | false> => {
    setSubmitAttempted(true)
    const found = runValidateForm(formData, schemaRef.current)
    setErrors(found)
    if (anyErrors(found)) {
      // Scroll the first invalid field into view — the user shouldn't
      // have to hunt for the error tooltip.
      const firstName = Object.keys(found)[0]
      if (firstName && typeof window !== 'undefined') {
        const el = document.querySelector(`[data-field-name="${firstName}"]`)
        if (el && 'scrollIntoView' in el) {
          (el as HTMLElement).scrollIntoView({ block: 'center', behavior: 'smooth' })
        }
      }
      return false
    }
    setSubmitting(true)
    try {
      return await handler()
    } catch (e: any) {
      // Server-side ApiValidationError shape from packages/core:
      //   { error: '...', fieldErrors: { name: ['...'] } }
      // Merge into the same map so the inline UI reflects server errors.
      const serverFieldErrors = e?.fieldErrors || e?.response?.fieldErrors
      if (serverFieldErrors && typeof serverFieldErrors === 'object') {
        const next: ErrorMap = {}
        for (const [k, v] of Object.entries(serverFieldErrors)) {
          next[k] = Array.isArray(v) ? (v as string[]) : [String(v)]
        }
        setErrors((prev) => ({ ...prev, ...next }))
        return false
      }
      throw e
    } finally {
      setSubmitting(false)
    }
  }, [])

  const clear = useCallback(() => {
    setErrors({})
    setSubmitAttempted(false)
  }, [])

  const setFieldError = useCallback((name: string, errs: string[]) => {
    setErrors((prev) => {
      const next = { ...prev }
      if (errs.length) next[name] = errs
      else delete next[name]
      return next
    })
  }, [])

  const value = useMemo<FormValidationApi>(() => ({
    errors, submitting, submitAttempted,
    hasErrors: anyErrors(errors),
    validateField, validateAll, submit, clear, setFieldError,
  }), [errors, submitting, submitAttempted, validateField, validateAll, submit, clear, setFieldError])

  // Mirror the current api into the consumer-supplied ref so a parent
  // submit handler can call `apiRef.current.submit(...)` without being
  // a descendant of this provider. Updated on every render so callers
  // always see the latest closures.
  if (apiRef) apiRef.current = value

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Read validation state from anywhere inside FormValidationProvider.
 *  Returns null when called outside a provider so consumers can gracefully
 *  no-op (e.g. a field rendered as a stand-alone preview). */
export function useFormValidation(): FormValidationApi | null {
  return useContext(Ctx)
}
