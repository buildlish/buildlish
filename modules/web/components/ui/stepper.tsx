import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface StepperStep {
  /** Stable id — used as React key and for `value` matching. */
  id: string
  /** Short label shown next to the marker. */
  label: string
  /** Optional one-line hint shown under the label. */
  description?: string
  /** Optional custom icon (lucide component or any ReactNode). Defaults to a digit. */
  icon?: React.ReactNode
  /** Optional explicit state. If omitted the state is inferred from `activeId`/`completedIds`. */
  state?: "pending" | "active" | "completed" | "error"
}

export interface StepperProps {
  steps: StepperStep[]
  /** Id of the active step. Anything before it is considered completed unless `completedIds` overrides. */
  activeId?: string
  /** Explicit completed-step set. Use when steps complete out of order (e.g. branching wizards). */
  completedIds?: string[]
  /** Click handler — fires when the user clicks a marker. Receives the step id. */
  onStepClick?: (id: string) => void
  /** Stepper orientation. Defaults to horizontal. */
  orientation?: "horizontal" | "vertical"
  /** `compact` hides the labels under the markers (icon-only rail). */
  compact?: boolean
  className?: string
}

type ResolvedState = NonNullable<StepperStep["state"]>

function resolveState(
  step: StepperStep,
  index: number,
  steps: StepperStep[],
  activeId?: string,
  completedIds?: string[],
): ResolvedState {
  if (step.state) return step.state
  if (completedIds?.includes(step.id)) return "completed"
  if (!activeId) return "pending"
  const activeIndex = steps.findIndex((s) => s.id === activeId)
  if (activeIndex < 0) return "pending"
  if (index < activeIndex) return "completed"
  if (index === activeIndex) return "active"
  return "pending"
}

const STATE_RING: Record<ResolvedState, string> = {
  pending: "bg-muted text-muted-foreground border-border",
  active: "bg-primary text-primary-foreground border-primary shadow-sm",
  completed: "bg-primary/15 text-primary border-primary/30",
  error: "bg-destructive/15 text-destructive border-destructive/30",
}

const CONNECTOR: Record<ResolvedState, string> = {
  pending: "bg-border",
  active: "bg-gradient-to-r from-primary to-border",
  completed: "bg-primary/40",
  error: "bg-destructive/40",
}

/**
 * Multi-step wizard / onboarding progress indicator. Pure presentation —
 * the host owns the state machine. Render in either orientation.
 *
 * Horizontal:    [1]─label─[2]─label─[3]─label
 * Vertical:      [1] label
 *                 │  description
 *                [2] label …
 */
export function Stepper({
  steps,
  activeId,
  completedIds,
  onStepClick,
  orientation = "horizontal",
  compact = false,
  className,
}: StepperProps) {
  const isVertical = orientation === "vertical"

  return (
    <ol
      className={cn(
        isVertical ? "flex flex-col gap-3" : "flex items-center gap-3",
        className,
      )}
    >
      {steps.map((step, i) => {
        const state = resolveState(step, i, steps, activeId, completedIds)
        const last = i === steps.length - 1
        const clickable = !!onStepClick && state !== "active"

        const marker = (
          <button
            type="button"
            disabled={!clickable}
            onClick={clickable ? () => onStepClick!(step.id) : undefined}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
              STATE_RING[state],
              clickable && "cursor-pointer hover:opacity-80",
              !clickable && "cursor-default",
            )}
            aria-current={state === "active" ? "step" : undefined}
            aria-label={step.label}
          >
            {state === "completed" ? (
              <Check className="h-4 w-4" />
            ) : step.icon ? (
              step.icon
            ) : (
              i + 1
            )}
          </button>
        )

        return (
          <li
            key={step.id}
            className={cn(
              "flex items-center gap-2 min-w-0",
              isVertical ? "flex-row" : "flex-row",
            )}
          >
            {marker}
            {!compact && (
              <div className="min-w-0 flex flex-col leading-tight">
                <span
                  className={cn(
                    "text-sm font-medium truncate",
                    state === "active" ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {step.label}
                </span>
                {step.description && (
                  <span className="text-[11px] text-muted-foreground/80 truncate">
                    {step.description}
                  </span>
                )}
              </div>
            )}
            {!last && (
              <span
                aria-hidden
                className={cn(
                  isVertical ? "ms-4 h-6 w-px" : "flex-1 h-px min-w-[24px]",
                  CONNECTOR[state],
                )}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default Stepper
