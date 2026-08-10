'use client'

import React from 'react'
import { AtSign } from 'lucide-react'

/**
 * AppMentions — global `@` mention popover for apps.
 *
 * Listens to `input` events on the document. When a textarea is
 * focused AND its value contains a fresh `@token` at the caret, the
 * popover slides in beside the textarea with the matching apps.
 * Selecting one (Enter / click) replaces the `@token` with `@<code> `
 * so the gateway gets the app reference inline.
 *
 * Why event-driven instead of wrapping the textarea? The Composer is
 * exported from `@buildlish/module-ai` and reused everywhere — we
 * don't want to fork it just for this. Listening at the document
 * level keeps the mention infra additive: drop this provider into
 * any Yahya surface and `@`-mentions Just Work.
 *
 * The host passes the list of apps in via props (so this component
 * doesn't import the navigation store directly; modules/yahya
 * doesn't depend on modules/web).
 */
export interface AppMentionItem {
  code: string
  name: string
  description?: string
  icon?: React.ReactNode
}

interface AppMentionsProps {
  apps: AppMentionItem[]
}

interface ActiveTrigger {
  el: HTMLTextAreaElement | HTMLInputElement
  rect: DOMRect
  query: string
  /** Index of the `@` character in the textarea value. */
  atIndex: number
}

export const AppMentions: React.FC<AppMentionsProps> = ({ apps }) => {
  const [trigger, setTrigger] = React.useState<ActiveTrigger | null>(null)
  const [highlighted, setHighlighted] = React.useState(0)

  // ── Filter the app list against the in-flight query ──
  const matches = React.useMemo(() => {
    if (!trigger) return [] as AppMentionItem[]
    const q = trigger.query.toLowerCase()
    if (!q) return apps.slice(0, 8)
    return apps
      .filter(
        (a) =>
          a.code.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q),
      )
      .slice(0, 8)
  }, [trigger, apps])

  // ── Detect `@token` at the caret ─────────────────────────────────
  React.useEffect(() => {
    const detect = (target: EventTarget | null) => {
      const el = target as (HTMLTextAreaElement | HTMLInputElement) | null
      if (!el || !('value' in el)) return setTrigger(null)
      if (el.tagName !== 'TEXTAREA' && !(el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text')) {
        return setTrigger(null)
      }
      const caret = el.selectionStart ?? el.value.length
      const before = el.value.slice(0, caret)
      // Find the last `@` not preceded by a word char (so emails skip).
      const match = /(^|\s)@([\w-]*)$/.exec(before)
      if (!match) return setTrigger(null)
      const query = match[2] ?? ''
      const atIndex = caret - query.length - 1
      const rect = el.getBoundingClientRect()
      setTrigger({ el, rect, query, atIndex })
      setHighlighted(0)
    }

    const onInput = (e: Event) => detect(e.target)
    const onKeyUp = (e: KeyboardEvent) => detect(e.target)
    const onClick = (e: MouseEvent) => detect(e.target)
    document.addEventListener('input', onInput, true)
    document.addEventListener('keyup', onKeyUp, true)
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('keyup', onKeyUp, true)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  // ── Keyboard navigation when the popover is open ─────────────────
  React.useEffect(() => {
    if (!trigger || matches.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlighted((h) => (h + 1) % matches.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlighted((h) => (h - 1 + matches.length) % matches.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        commit(matches[highlighted]!)
      } else if (e.key === 'Escape') {
        setTrigger(null)
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, matches, highlighted])

  const commit = (app: AppMentionItem) => {
    if (!trigger) return
    const el = trigger.el
    const before = el.value.slice(0, trigger.atIndex)
    const after = el.value.slice((el.selectionStart ?? trigger.atIndex) || trigger.atIndex)
    const insert = `@${app.code} `
    const native = nativeValueSetter(el)
    const nextValue = `${before}${insert}${after}`
    if (native) {
      native.call(el, nextValue)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    } else {
      el.value = nextValue
    }
    const caret = before.length + insert.length
    try {
      el.setSelectionRange(caret, caret)
    } catch { /* ignore */ }
    setTrigger(null)
  }

  if (!trigger || matches.length === 0) return null

  // Position the popover BELOW the textarea, anchored to its left edge.
  const top = Math.min(trigger.rect.bottom + 6, window.innerHeight - 320)
  const left = Math.min(trigger.rect.left, window.innerWidth - 320)

  return (
    <div
      role="listbox"
      aria-label="Apps"
      className="fixed z-[60] w-72 rounded-lg border border-foreground/10 bg-background shadow-xl py-1 max-h-72 overflow-auto"
      style={{ top, left }}
    >
      <div className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground/45 font-semibold">
        <AtSign className="h-3 w-3" />
        Mention an app
      </div>
      {matches.map((app, i) => (
        <button
          key={app.code}
          type="button"
          role="option"
          aria-selected={i === highlighted}
          onMouseEnter={() => setHighlighted(i)}
          onMouseDown={(e) => {
            // mousedown (not click) so the textarea doesn't lose focus
            // before we set the value.
            e.preventDefault()
            commit(app)
          }}
          className={[
            'w-full text-left px-3 py-2 flex items-start gap-2 transition-colors',
            i === highlighted ? 'bg-foreground/[0.06]' : 'hover:bg-foreground/[0.04]',
          ].join(' ')}
        >
          {app.icon ?? (
            <span className="h-5 w-5 shrink-0 rounded bg-foreground/[0.08] flex items-center justify-center text-[10px] font-semibold text-foreground/65">
              {app.code.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{app.name}</div>
            {app.description && (
              <div className="text-[11px] text-foreground/55 truncate">{app.description}</div>
            )}
          </div>
          <span className="text-[10px] text-foreground/40 ml-2 mt-0.5 font-mono">@{app.code}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * The React-controlled-input trick: assigning `el.value` directly
 * doesn't fire React's onChange because React tracks the previous
 * value on the node. Pull the native setter from the prototype to
 * bypass that — same pattern the AiCursor uses.
 */
function nativeValueSetter(
  el: HTMLTextAreaElement | HTMLInputElement,
): ((v: string) => void) | null {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  return setter ? (setter as (v: string) => void) : null
}
