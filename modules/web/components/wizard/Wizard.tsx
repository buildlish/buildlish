/**
 * Wizard — multi-step runtime that the defineWizard() SDK produces.
 *
 * Two step styles, freely mixed inside a single wizard:
 *
 *   - **Auto-form** — declare `fields` (same shape as a view's field map)
 *     and the wizard renders inputs via the shared `renderField` helper.
 *   - **Custom React** — declare `render: WizardStepProps -> JSX` to take
 *     full control. The component receives `data`, `setData`, `goNext`,
 *     `goBack`, and `submitting` so it can implement anything (file
 *     uploads, embedded maps, API previews, …).
 *
 * Step hooks (`onEnter`, `onLeave`, `validate`, `skip`) let definitions
 * stay declarative for the common case while still allowing escape
 * hatches.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, Check, ArrowLeft, ArrowRight } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { renderField } from '../views/fields/renderField'
import { FormValidationProvider, type FormValidationApi } from '@/lib/validation/FormValidationContext'
import { hasErrors } from '@/lib/validation/validators'
import type { WizardDefinition, WizardStep, WizardStepProps } from './types'

const SIZE_CLASS: Record<string, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-2xl',
  lg: 'sm:max-w-4xl',
  xl: 'sm:max-w-6xl',
}

interface WizardProps {
  definition: WizardDefinition
  open: boolean
  onOpenChange: (open: boolean) => void
  token: string
  initialData?: Record<string, any>
  /** Resolved with the result of definition.onComplete on success. */
  onFinish: (result: any) => void
  /** Called when the user cancels. */
  onCancel: () => void
}

function getIcon(name?: string): React.ElementType | null {
  if (!name) return null
  const pascal = name.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return ((LucideIcons as any)[pascal] as React.ElementType) || null
}

export const Wizard: React.FC<WizardProps> = ({
  definition,
  open,
  onOpenChange,
  token,
  initialData,
  onFinish,
  onCancel,
}) => {
  const [data, setDataState] = useState<Record<string, any>>(() => ({
    ...(definition.initialData || {}),
    ...(initialData || {}),
  }))
  const [stepIndex, setStepIndex] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const enterFiredFor = useRef<number>(-1)
  // The FormValidationProvider for the active auto-form step mirrors its
  // api into this ref so `advance()` can call validateAll() without
  // living inside the provider subtree.
  const stepValidationApi = useRef<FormValidationApi | null>(null)

  // Resolve the steps that should actually render (skip predicate gating).
  // Memo on `data` so a step can become reachable mid-flight if an earlier
  // step toggles the value that gated it.
  const visibleSteps = useMemo(
    () => definition.steps.filter((s) => !s.skip || !s.skip(data)),
    [definition.steps, data],
  )

  const step: WizardStep | undefined = visibleSteps[stepIndex]
  const isFirst = stepIndex === 0
  const isLast = stepIndex === visibleSteps.length - 1

  const setData = (patch: Partial<Record<string, any>>) => {
    setDataState((prev) => ({ ...prev, ...patch }))
  }

  // Fire onEnter when entering a step. Tracked separately from stepIndex so
  // remounts (e.g. dev HMR) don't re-fire it for the same step.
  useEffect(() => {
    if (!open || !step) return
    if (enterFiredFor.current === stepIndex) return
    enterFiredFor.current = stepIndex
    const run = async () => {
      try {
        const patch = await step.onEnter?.(data)
        if (patch) setData(patch)
      } catch (e: any) {
        toast.error(e?.message || 'Step initialisation failed')
      }
    }
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIndex])

  // Reset state when re-opened with potentially new initialData.
  useEffect(() => {
    if (open) {
      setStepIndex(0)
      setError(null)
      enterFiredFor.current = -1
      setDataState({ ...(definition.initialData || {}), ...(initialData || {}) })
    }
  }, [open, definition.id, initialData, definition.initialData])

  const advance = async () => {
    if (!step) return
    setError(null)

    // 1. Step validate
    if (step.validate) {
      try {
        const err = await step.validate(data)
        if (err) {
          setError(err)
          return
        }
      } catch (e: any) {
        setError(e?.message || 'Validation failed')
        return
      }
    }

    // 2. Auto-form schema validation — only when the step uses `fields`.
    //    Runs the shared validator so every rule (required, type, length,
    //    pattern, enum, custom) surfaces inline under each input via
    //    <FieldError /> instead of one terse banner at the bottom.
    if (!step.render && step.fields && stepValidationApi.current) {
      const errs = stepValidationApi.current.validateAll(data)
      if (hasErrors(errs)) {
        setError('Please fix the highlighted fields.')
        return
      }
    }

    // 3. onLeave hook merges its patch into data BEFORE the next step
    //    sees it (otherwise we'd race against React's state batcher).
    let nextData = data
    if (step.onLeave) {
      try {
        const patch = await step.onLeave(data)
        if (patch) {
          nextData = { ...data, ...patch }
          setDataState(nextData)
        }
      } catch (e: any) {
        setError(e?.message || 'Failed to leave step')
        return
      }
    }

    if (isLast) {
      // Finish — onComplete owns the result. Throw to keep the dialog
      // open with an error message.
      setSubmitting(true)
      try {
        const result = await definition.onComplete(nextData)
        onFinish(result)
      } catch (e: any) {
        const msg = e?.message || 'Failed to complete'
        setError(msg)
        toast.error(msg)
      } finally {
        setSubmitting(false)
      }
      return
    }

    setStepIndex((i) => Math.min(i + 1, visibleSteps.length - 1))
  }

  const retreat = () => {
    setError(null)
    setStepIndex((i) => Math.max(i - 1, 0))
  }

  const stepProps: WizardStepProps = {
    data,
    setData,
    token,
    goNext: () => void advance(),
    goBack: retreat,
    submitting,
  }

  const Icon = getIcon(definition.icon)
  const sizeClass = SIZE_CLASS[definition.size || 'md'] ?? SIZE_CLASS.md

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); onOpenChange(o) }}>
      <DialogContent className={cn(sizeClass, 'p-0 gap-0 overflow-hidden')}>
        <DialogHeader className="px-6 pt-5 pb-3 border-b">
          <div className="flex items-start gap-3">
            {Icon && (
              <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base font-semibold">{definition.title}</DialogTitle>
              {definition.description && (
                <DialogDescription className="mt-0.5 text-xs">
                  {definition.description}
                </DialogDescription>
              )}
            </div>
          </div>

          {/* Step indicator. Shown as a row of dots + active label so it
              works at any step count without breaking the layout. */}
          <div className="mt-4 flex items-center gap-2">
            {visibleSteps.map((s, i) => (
              <div
                key={s.id}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  i < stepIndex ? 'bg-primary' : i === stepIndex ? 'bg-primary' : 'bg-muted',
                )}
                aria-current={i === stepIndex ? 'step' : undefined}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Step {stepIndex + 1} of {visibleSteps.length}</span>
            {step?.title && <span className="font-medium text-foreground">{step.title}</span>}
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <div className="px-6 py-5 space-y-4">
            {step?.description && (
              <p className="text-sm text-muted-foreground">{step.description}</p>
            )}
            {step?.render ? (
              <step.render {...stepProps} />
            ) : step?.fields ? (
              <FormValidationProvider schema={step.fields} apiRef={stepValidationApi}>
                <AutoFormStep step={step} data={data} setData={setData} token={token} />
              </FormValidationProvider>
            ) : (
              <p className="text-sm text-muted-foreground italic">
                Step has no content. Add `fields` or `render`.
              </p>
            )}

            {error && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="px-6 py-3 border-t flex sm:flex-row items-center justify-between gap-2">
          <div className="text-xs text-muted-foreground">{definition.footer}</div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => { onCancel(); onOpenChange(false) }}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={retreat}
              disabled={isFirst || submitting}
            >
              <ArrowLeft className="h-3.5 w-3.5 me-1.5" />
              Back
            </Button>
            <Button onClick={() => void advance()} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />
                  Finishing…
                </>
              ) : isLast ? (
                <>
                  <Check className="h-3.5 w-3.5 me-1.5" />
                  {step?.nextLabel || 'Finish'}
                </>
              ) : (
                <>
                  {step?.nextLabel || 'Next'}
                  <ArrowRight className="h-3.5 w-3.5 ms-1.5" />
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Auto-form step ────────────────────────────────────────────────────

interface AutoFormStepProps {
  step: WizardStep
  data: Record<string, any>
  setData: (patch: Partial<Record<string, any>>) => void
  token: string
}

const AutoFormStep: React.FC<AutoFormStepProps> = ({ step, data, setData, token }) => {
  const fields = step.fields || {}
  const groups = step.groups || [{ columns: 2, fields: Object.keys(fields) }]

  return (
    <div className="space-y-5">
      {groups.map((group, gi) => (
        <div key={gi} className="space-y-2.5">
          {group.string && (
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.string}
            </h4>
          )}
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: `repeat(${group.columns || 2}, minmax(0, 1fr))` }}
          >
            {group.fields.map((name) => {
              const def = fields[name]
              if (!def) return null
              return (
                <div key={name} className="min-w-0">
                  {renderField({
                    fieldName: name,
                    fieldDef: def,
                    value: data[name] ?? '',
                    onChange: (val) => setData({ [name]: val }),
                    token,
                    model: step.model,
                    formData: data,
                  })}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
