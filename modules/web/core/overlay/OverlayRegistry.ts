import type { ComponentType } from 'react'

/**
 * Overlay kinds — every registered overlay declares one, which tells the
 * OverlayHost which chrome (Dialog / Sheet / Popover / Wizard / Fullscreen)
 * to wrap the user's component in. Adding a new kind only requires:
 *   1. Extending this union.
 *   2. Handling the new branch in OverlayHost.
 */
export type OverlayKind =
  | 'dialog'      // centered modal
  | 'sheet'       // side drawer (right by default)
  | 'popover'     // anchored, non-modal
  | 'wizard'      // multi-step; uses the Wizard runtime instead of a custom component
  | 'fullscreen'  // edge-to-edge surface

export interface OverlayComponentProps {
  /** Resolve the overlay's promise with this result and close it. */
  close: (result?: any) => void
  /** Cancel — rejects the promise. Same as user-initiated cancel. */
  cancel: (reason?: any) => void
  /** Caller props from Overlay.open(id, props). */
  [key: string]: any
}

export interface OverlayRegistration {
  /** Stable id. */
  id: string
  /** Kind drives chrome selection in OverlayHost. */
  kind: OverlayKind
  /** The component rendered inside the chrome. Not required for `wizard`
   *  kind — wizards resolve through WizardRegistry instead. */
  component?: ComponentType<OverlayComponentProps>
  /** Optional size hint passed to the chrome where supported
   *  (sm / md / lg / xl). */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Sheet side — only used when kind === 'sheet'. */
  side?: 'left' | 'right' | 'top' | 'bottom'
  /** Disable outside-click / ESC dismissal — useful for destructive
   *  confirmations or wizards where the user shouldn't lose progress. */
  dismissible?: boolean
  /** Module that registered this overlay (debugging / studio). */
  module?: string
}

class _OverlayRegistry {
  private byId = new Map<string, OverlayRegistration>()

  register(reg: OverlayRegistration): void {
    if (this.byId.has(reg.id)) {
      console.warn(`[OverlayRegistry] Overwriting existing overlay "${reg.id}"`)
    }
    this.byId.set(reg.id, reg)
  }

  get(id: string): OverlayRegistration | undefined {
    return this.byId.get(id)
  }

  has(id: string): boolean {
    return this.byId.has(id)
  }

  list(): OverlayRegistration[] {
    return Array.from(this.byId.values())
  }
}

export const OverlayRegistry = new _OverlayRegistry()
