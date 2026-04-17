import React from 'react'
import { cn } from '@/lib/utils'
import { ChevronRight, X } from 'lucide-react'
import { translate } from '@/lib/i18n'

interface WorkflowState {
  label: string
  sequence?: number
  color?: string
}

interface WorkflowTransition {
  from: string | string[]
  to: string
  label?: string
  groups?: string[]
}

interface StatusBarProps {
  workflow: {
    field: string
    states: Record<string, WorkflowState>
  }
  currentState: string
  transitions?: WorkflowTransition[]
  onTransition?: (toState: string) => void
  readonly?: boolean
}

/**
 * Visual workflow status bar — renders states as a horizontal pipeline.
 * Current state is highlighted, clickable states trigger transitions.
 *
 * Layout:
 *   [Draft] → [Confirmed] → [Done]     × Cancelled
 */
export const StatusBar: React.FC<StatusBarProps> = ({
  workflow,
  currentState,
  transitions = [],
  onTransition,
  readonly = false,
}) => {
  // Sort states by sequence, separate terminal/negative states
  const entries = Object.entries(workflow.states).map(([key, state]) => ({
    key,
    ...state,
    sequence: state.sequence ?? 99,
  }))

  // Terminal states: typically 'cancelled', 'rejected' — states with no outgoing transitions
  // and usually have negative connotation. We detect them by checking if they have no transitions FROM them.
  const terminalKeys = new Set<string>()
  const allFromStates = new Set<string>()
  // Gather all states that appear as a "from" in any transition
  for (const t of (workflow as any).transitions || []) {
    const froms = Array.isArray(t.from) ? t.from : [t.from]
    froms.forEach((f: string) => allFromStates.add(f))
  }
  // If a state has no outgoing transitions AND has a negative name, treat as terminal
  const NEGATIVE_NAMES = ['cancelled', 'canceled', 'rejected', 'refused', 'closed', 'archived']
  for (const e of entries) {
    if (!allFromStates.has(e.key) && NEGATIVE_NAMES.includes(e.key.toLowerCase())) {
      terminalKeys.add(e.key)
    }
  }

  const mainStates = entries
    .filter(e => !terminalKeys.has(e.key))
    .sort((a, b) => a.sequence - b.sequence)

  const terminalStates = entries
    .filter(e => terminalKeys.has(e.key))
    .sort((a, b) => a.sequence - b.sequence)

  // Which states can we transition TO from the current state?
  const transitionTargets = new Set(transitions.map(t => t.to))

  const currentIdx = mainStates.findIndex(s => s.key === currentState)

  const handleClick = (stateKey: string) => {
    if (readonly || !onTransition) return
    if (!transitionTargets.has(stateKey)) return
    if (stateKey === currentState) return
    onTransition(stateKey)
  }

  return (
    <div className="flex items-center gap-1.5 px-4 py-2.5" role="group" aria-label="Workflow status">
      {/* Main pipeline states */}
      {mainStates.map((state, idx) => {
        const isCurrent = state.key === currentState
        const isPast = currentIdx >= 0 && idx < currentIdx
        const isClickable = !readonly && transitionTargets.has(state.key) && !isCurrent
        const color = state.color

        return (
          <React.Fragment key={state.key}>
            {idx > 0 && (
              <ChevronRight className={cn(
                'h-3.5 w-3.5 shrink-0 transition-colors',
                isPast ? 'text-success/60' : 'text-muted-foreground/30'
              )} />
            )}
            <button
              type="button"
              disabled={!isClickable}
              onClick={() => handleClick(state.key)}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium transition-all duration-normal whitespace-nowrap',
                isCurrent && 'text-primary-foreground shadow-sm',
                isCurrent && !color && 'bg-primary',
                isPast && 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400',
                !isCurrent && !isPast && 'bg-muted text-muted-foreground',
                isClickable && 'hover:ring-2 hover:ring-primary/20 cursor-pointer active:scale-95',
                !isClickable && !isCurrent && 'cursor-default',
              )}
              style={isCurrent && color ? { backgroundColor: color, color: '#fff' } : undefined}
              title={translate(state.label)}
            >
              {translate(state.label)}
            </button>
          </React.Fragment>
        )
      })}

      {/* Terminal states (cancelled, rejected) — shown at right with separator */}
      {terminalStates.length > 0 && (
        <>
          <div className="flex-1" />
          {terminalStates.map(state => {
            const isCurrent = state.key === currentState
            const isClickable = !readonly && transitionTargets.has(state.key) && !isCurrent

            return (
              <button
                key={state.key}
                type="button"
                disabled={!isClickable}
                onClick={() => handleClick(state.key)}
                className={cn(
                  'flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-all duration-normal whitespace-nowrap',
                  isCurrent && 'bg-destructive text-destructive-foreground shadow-sm',
                  !isCurrent && 'bg-muted text-muted-foreground',
                  isClickable && 'hover:ring-2 hover:ring-destructive/20 cursor-pointer active:scale-95',
                  !isClickable && !isCurrent && 'cursor-default',
                )}
                title={translate(state.label)}
              >
                <X className="h-3 w-3" />
                {translate(state.label)}
              </button>
            )
          })}
        </>
      )}
    </div>
  )
}
