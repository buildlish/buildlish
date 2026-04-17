import { useEffect, useCallback, useRef } from 'react'

export interface ShortcutDefinition {
  /** Key combo: 'ctrl+s', 'ctrl+shift+n', 'alt+h', 'escape' */
  keys: string
  /** Handler function */
  handler: (e: KeyboardEvent) => void
  /** Only active when this returns true (default: always active) */
  when?: () => boolean
  /** Prevent default browser behavior (default: true) */
  preventDefault?: boolean
  /** Description for command palette / help display */
  description?: string
}

function parseKeys(combo: string): { ctrl: boolean; shift: boolean; alt: boolean; meta: boolean; key: string } {
  const parts = combo.toLowerCase().split('+').map(p => p.trim())
  return {
    ctrl: parts.includes('ctrl') || parts.includes('mod'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
    meta: parts.includes('meta') || parts.includes('mod'),
    key: parts.filter(p => !['ctrl', 'shift', 'alt', 'meta', 'mod'].includes(p))[0] || '',
  }
}

function matchesEvent(e: KeyboardEvent, parsed: ReturnType<typeof parseKeys>): boolean {
  const isMac = navigator.platform.toUpperCase().includes('MAC')
  const ctrlOrMeta = isMac ? e.metaKey : e.ctrlKey

  if (parsed.ctrl && !ctrlOrMeta) return false
  if (parsed.meta && !e.metaKey) return false
  if (parsed.shift && !e.shiftKey) return false
  if (parsed.alt && !e.altKey) return false

  // Don't match if extra modifiers are pressed that aren't in the combo
  if (!parsed.ctrl && !parsed.meta && (e.ctrlKey || e.metaKey)) return false
  if (!parsed.shift && e.shiftKey) return false
  if (!parsed.alt && e.altKey) return false

  return e.key.toLowerCase() === parsed.key
}

/**
 * Global keyboard shortcut system.
 * Shortcuts are active as long as the component is mounted.
 * Automatically ignores shortcuts when user is typing in an input/textarea.
 */
export function useKeyboardShortcuts(shortcuts: ShortcutDefinition[]) {
  const shortcutsRef = useRef(shortcuts)
  shortcutsRef.current = shortcuts

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Skip if user is typing in an input, textarea, or contenteditable
      const target = e.target as HTMLElement
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        // Still allow Escape and Ctrl+S even in inputs
        const isEscape = e.key === 'Escape'
        const isCtrlS = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's'
        if (!isEscape && !isCtrlS) return
      }

      for (const shortcut of shortcutsRef.current) {
        const parsed = parseKeys(shortcut.keys)
        if (matchesEvent(e, parsed)) {
          if (shortcut.when && !shortcut.when()) continue
          if (shortcut.preventDefault !== false) e.preventDefault()
          shortcut.handler(e)
          return
        }
      }
    }

    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])
}

/**
 * Pre-built shortcuts for form views
 */
export function useFormShortcuts(opts: {
  onSave?: () => void
  onEdit?: () => void
  onDiscard?: () => void
  onNew?: () => void
  onBack?: () => void
  isEditing?: boolean
}) {
  const shortcuts: ShortcutDefinition[] = []

  if (opts.onSave) {
    shortcuts.push({
      keys: 'ctrl+s',
      handler: () => opts.onSave!(),
      description: 'Save record',
    })
  }
  if (opts.onEdit) {
    shortcuts.push({
      keys: 'ctrl+e',
      handler: () => opts.onEdit!(),
      when: () => !opts.isEditing,
      description: 'Edit record',
    })
  }
  if (opts.onDiscard) {
    shortcuts.push({
      keys: 'escape',
      handler: () => opts.onDiscard!(),
      when: () => !!opts.isEditing,
      description: 'Discard changes',
    })
  }
  if (opts.onNew) {
    shortcuts.push({
      keys: 'ctrl+shift+n',
      handler: () => opts.onNew!(),
      description: 'Create new record',
    })
  }
  if (opts.onBack) {
    shortcuts.push({
      keys: 'alt+left',
      handler: () => opts.onBack!(),
      description: 'Go back',
      preventDefault: false,
    })
  }

  useKeyboardShortcuts(shortcuts)
}

/**
 * Pre-built shortcuts for list views
 */
export function useListShortcuts(opts: {
  onNew?: () => void
  onRefresh?: () => void
  onSelectAll?: () => void
  onDeleteSelected?: () => void
  onExport?: () => void
}) {
  const shortcuts: ShortcutDefinition[] = []

  if (opts.onNew) {
    shortcuts.push({
      keys: 'ctrl+shift+n',
      handler: () => opts.onNew!(),
      description: 'Create new record',
    })
  }
  if (opts.onRefresh) {
    shortcuts.push({
      keys: 'ctrl+r',
      handler: () => opts.onRefresh!(),
      description: 'Refresh list',
    })
  }
  if (opts.onSelectAll) {
    shortcuts.push({
      keys: 'ctrl+a',
      handler: () => opts.onSelectAll!(),
      description: 'Select all',
    })
  }
  if (opts.onDeleteSelected) {
    shortcuts.push({
      keys: 'ctrl+d',
      handler: () => opts.onDeleteSelected!(),
      description: 'Delete selected',
    })
  }

  useKeyboardShortcuts(shortcuts)
}
