import type { ComponentType, ReactNode } from 'react'

/** Props passed to every custom step's React component. */
export interface WizardStepProps<TData = Record<string, any>> {
  /** Accumulated data across all steps. */
  data: TData
  /** Merge a partial update into the wizard's data. */
  setData: (patch: Partial<TData>) => void
  /** Auth token, passed through for components that talk to the API. */
  token: string
  /** Programmatically advance/retreat — usually you don't need this; let
   *  the wizard chrome's Back/Next buttons handle it. */
  goNext: () => void
  goBack: () => void
  /** True while the wizard is awaiting onComplete to resolve. */
  submitting: boolean
}

export interface WizardStep<TData = Record<string, any>> {
  id: string
  title?: string
  description?: string
  /** Auto-form mode — declare a flat field map (same shape as view fields). */
  fields?: Record<string, any>
  /** Optional layout grouping for the auto-form. */
  groups?: Array<{ string?: string; columns?: number; fields: string[] }>
  /** Optional model name — used by relation fields for fk lookups. */
  model?: string
  /** Custom React mode — full control over the step body. Takes precedence
   *  over `fields` when both are present. */
  render?: ComponentType<WizardStepProps<TData>>
  /** Override the Next button label for this step. */
  nextLabel?: string
  /** Skip the step entirely when this returns true. */
  skip?: (data: TData) => boolean
  /** Validate before advancing. Return an error message to block, or null
   *  to allow. Promise allowed for async checks. */
  validate?: (data: TData) => string | null | Promise<string | null>
  /** Fires when the user enters the step. Return a partial to merge. */
  onEnter?: (data: TData) => Partial<TData> | void | Promise<Partial<TData> | void>
  /** Fires when the user leaves the step (next or finish). Return a
   *  partial to merge before the next step / completion sees the data. */
  onLeave?: (data: TData) => Partial<TData> | void | Promise<Partial<TData> | void>
}

export interface WizardDefinition<TData = Record<string, any>> {
  /** Stable id — registered in WizardRegistry and opened programmatically
   *  via Overlay.open(id, initialData) (or `defineWizard(...).open()`). */
  id: string
  /** Dialog title shown in the header. */
  title: string
  /** Optional one-line description shown under the title. */
  description?: string
  /** Lucide icon name shown next to the title. */
  icon?: string
  /** Step list. Conditional steps with `skip` are evaluated at runtime. */
  steps: WizardStep<TData>[]
  /** Called once the user completes the final step. Receives the merged
   *  data. Throw to keep the wizard open with an error toast. */
  onComplete: (data: TData) => Promise<any> | any
  /** Optional seed data merged into the wizard's state at open time. */
  initialData?: Partial<TData>
  /** Dialog width preset. */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Optional footer content (e.g. a "Saved drafts" link). Renders to the
   *  left of the navigation buttons. */
  footer?: ReactNode
}
