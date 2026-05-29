'use client'

/**
 * AiCursorOverlay — the visual layer for Yahya performing UI actions.
 *
 * Mounted once at the shell root. While `current` is non-null, it
 * renders three pieces on top of the workspace:
 *
 *   • a translucent ring around the target element (the "spotlight")
 *   • a small petal cursor that slides to the target
 *   • an optional caption ("Filling name…")
 *
 * For `type` actions it ALSO mutates the target's value and dispatches
 * an `input` event per character so controlled React inputs (the
 * Buildlish form components) re-render and persist the value just as
 * if the user had typed it themselves. This is what makes "the agent
 * write into your form live" work end-to-end.
 *
 * Selectors that can't be resolved drop the action silently (UI may
 * have unmounted between when the agent decided and the action ran).
 */
import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAiCursor, installWindowApi } from './useAiCursor'

const DEFAULT_HIGHLIGHT_MS = 1200
const DEFAULT_PER_CHAR_MS = 35

export function AiCursorOverlay() {
  const current = useAiCursor((s) => s.current)
  const visible = useAiCursor((s) => s.visible)
  const targetRect = useAiCursor((s) => s.targetRect)
  const caption = useAiCursor((s) => s.caption)
  const setCurrent = useAiCursor((s) => s._setCurrent)
  const setTargetRect = useAiCursor((s) => s._setTargetRect)
  const setCaption = useAiCursor((s) => s._setCaption)

  // Install the window.aiCursor global once the overlay is mounted.
  useEffect(() => { installWindowApi() }, [])

  // Run the current action when it changes.
  useEffect(() => {
    if (!current) return
    let cancelled = false
    const finish = () => { if (!cancelled) setCurrent(null) }

    const resolveTarget = (): HTMLElement | null => {
      try {
        const el = document.querySelector(current.kind !== 'clear' ? current.selector : '*')
        return el instanceof HTMLElement ? el : null
      } catch { return null }
    }

    const placeAt = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect()
      setTargetRect(rect)
    }

    const trackForReflow = (el: HTMLElement, until: number) => {
      // While an action is in flight the target may scroll or resize.
      // Re-read the rect on a rAF until the deadline so the cursor
      // stays anchored. Cheap because we only do it during actions.
      let stopped = false
      const loop = () => {
        if (stopped || cancelled || Date.now() > until) return
        placeAt(el)
        requestAnimationFrame(loop)
      }
      loop()
      return () => { stopped = true }
    }

    const el = resolveTarget()
    if (!el) {
      finish()
      return () => { cancelled = true }
    }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    placeAt(el)
    setCaption(current.kind !== 'clear' ? (current.label ?? defaultCaption(current)) : null)

    if (current.kind === 'highlight') {
      const ms = current.durationMs ?? DEFAULT_HIGHLIGHT_MS
      const cleanup = trackForReflow(el, Date.now() + ms)
      const t = setTimeout(finish, ms)
      return () => { cancelled = true; clearTimeout(t); cleanup() }
    }

    if (current.kind === 'click') {
      const cleanup = trackForReflow(el, Date.now() + 700)
      const t = setTimeout(() => {
        try { (el as HTMLElement).click() } catch { /* element may not be clickable */ }
        finish()
      }, 450)
      return () => { cancelled = true; clearTimeout(t); cleanup() }
    }

    if (current.kind === 'type') {
      const input = el as HTMLInputElement | HTMLTextAreaElement
      const start = String((input as any).value ?? '')
      const target = start + current.text
      const per = current.perCharMs ?? DEFAULT_PER_CHAR_MS
      const cleanup = trackForReflow(el, Date.now() + per * (current.text.length + 2))
      let i = start.length
      const native = nativeValueSetter(input)
      try { input.focus() } catch { /* ignore */ }
      const step = () => {
        if (cancelled) return
        if (i >= target.length) {
          finish()
          return
        }
        i++
        native?.call(input, target.slice(0, i))
        input.dispatchEvent(new Event('input', { bubbles: true }))
        setTimeout(step, per)
      }
      step()
      return () => { cancelled = true; cleanup() }
    }

    finish()
    return () => { cancelled = true }
  }, [current, setCurrent, setTargetRect, setCaption])

  if (!visible || !targetRect) return null

  // Anchor cursor at the centre-right of the target.
  const cursorX = targetRect.right + 6
  const cursorY = targetRect.top + targetRect.height / 2

  return (
    <div className="fixed inset-0 z-[60] pointer-events-none">
      {/* Spotlight ring around the target */}
      <AnimatePresence>
        <motion.div
          key="ring"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="absolute rounded-lg"
          style={{
            top: targetRect.top - 6,
            left: targetRect.left - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
            boxShadow:
              '0 0 0 2px #FF6B5A, 0 0 0 6px rgba(255,107,90,0.18), 0 0 32px rgba(129,140,248,0.35)',
            background: 'rgba(129,140,248,0.04)',
          }}
        />
      </AnimatePresence>

      {/* The cursor itself */}
      <motion.div
        key="cursor"
        animate={{ x: cursorX, y: cursorY }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className="absolute -translate-y-1/2"
      >
        <YahyaCursorMark />
        {caption && (
          <div className="absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-foreground text-background text-[11px] font-medium px-2.5 py-1 shadow-lg">
            {caption}
          </div>
        )}
      </motion.div>
    </div>
  )
}

function defaultCaption(action: Exclude<NonNullable<ReturnType<typeof useAiCursor.getState>['current']>, { kind: 'clear' }>): string {
  switch (action.kind) {
    case 'highlight': return 'Looking at this…'
    case 'type':      return 'Typing…'
    case 'click':     return 'Clicking…'
  }
}

function YahyaCursorMark() {
  const hues = ['#FF6B5A', '#FFA055', '#FFC93C', '#2DD4BF', '#7DD3FC', '#818CF8']
  return (
    <svg width={24} height={24} viewBox="0 0 100 100" aria-hidden="true" style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.25))' }}>
      <g transform="translate(50 50)">
        {hues.map((hex, i) => (
          <ellipse
            key={i}
            cx={0} cy={-26} rx={14} ry={22}
            fill={hex}
            transform={`rotate(${(i / hues.length) * 360})`}
            opacity={0.95}
          />
        ))}
        <circle cx={0} cy={0} r={10} fill="white" />
      </g>
    </svg>
  )
}

/**
 * The React 16+ trick: assigning to `input.value` directly doesn't
 * trigger React's onChange because React tracks the prev value on the
 * node. Pull the *native* setter from the prototype to bypass that,
 * then dispatch the synthetic input event so controlled components
 * see the new value.
 */
function nativeValueSetter(el: HTMLInputElement | HTMLTextAreaElement): ((v: string) => void) | null {
  const proto = el instanceof HTMLTextAreaElement
    ? window.HTMLTextAreaElement.prototype
    : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  return setter ? (setter as (v: string) => void) : null
}
