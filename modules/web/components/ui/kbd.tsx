import * as React from "react"
import { cn } from "@/lib/utils"

export interface KbdProps extends React.HTMLAttributes<HTMLElement> {
  /** Shortcut shape: a single key, or an array of keys joined with `+`. */
  keys?: string | string[]
  /** Visual size — matches the host text. */
  size?: "xs" | "sm" | "md"
}

// Common symbol aliases — the rest pass through verbatim so callers
// keep full control over what they display.
const SYMBOLS: Record<string, string> = {
  cmd: "⌘",
  command: "⌘",
  meta: "⌘",
  ctrl: "⌃",
  control: "⌃",
  alt: "⌥",
  option: "⌥",
  shift: "⇧",
  enter: "↵",
  return: "↵",
  esc: "⎋",
  escape: "⎋",
  tab: "⇥",
  backspace: "⌫",
  delete: "⌦",
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  space: "␣",
}

function renderKey(raw: string): string {
  const lower = raw.toLowerCase().trim()
  return SYMBOLS[lower] || raw.toUpperCase()
}

const SIZE_CLASSES: Record<Required<KbdProps>["size"], string> = {
  xs: "h-4 min-w-[1rem] px-1 text-[10px]",
  sm: "h-5 min-w-[1.25rem] px-1.5 text-[11px]",
  md: "h-6 min-w-[1.5rem] px-2 text-xs",
}

/**
 * Keyboard hint — renders one or more `<kbd>` chips with sensible
 * defaults for symbol substitution (⌘, ⌃, ↵, etc.). The command palette,
 * tooltip footers, and onboarding hints all want the same shape; one
 * primitive keeps them consistent.
 *
 * Pass a single key or a chord:
 *
 *   <Kbd keys="?" />
 *   <Kbd keys={["cmd", "k"]} />          → ⌘ + K
 *   <Kbd keys={["shift", "cmd", "p"]} /> → ⇧ + ⌘ + P
 */
export function Kbd({ keys = "", size = "sm", className, children, ...props }: KbdProps) {
  const parts = React.useMemo(() => {
    if (children) return null
    if (Array.isArray(keys)) return keys
    if (typeof keys === "string") return keys ? keys.split("+").map((p) => p.trim()) : []
    return []
  }, [keys, children])

  if (children) {
    return (
      <kbd
        className={cn(
          "inline-flex items-center justify-center rounded border border-border bg-muted font-mono font-medium text-muted-foreground",
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {children}
      </kbd>
    )
  }

  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} {...props}>
      {parts!.map((k, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className="text-muted-foreground/60 text-[10px]">+</span>}
          <kbd
            className={cn(
              "inline-flex items-center justify-center rounded border border-border bg-muted font-mono font-medium text-muted-foreground",
              SIZE_CLASSES[size],
            )}
          >
            {renderKey(k)}
          </kbd>
        </React.Fragment>
      ))}
    </span>
  )
}

export default Kbd
