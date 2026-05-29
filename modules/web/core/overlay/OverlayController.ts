/**
 * OverlayController — programmatic open / close for any registered
 * overlay (dialog, sheet, popover, wizard, fullscreen).
 *
 *   Overlay.open('quick-contact', { name: 'Acme' })       // wizard
 *   Overlay.open('confirm-delete', { ids: [1, 2] })        // dialog
 *   Overlay.open('lead-quick-view', { leadId })            // sheet
 *
 * Single mounted <OverlayHost /> subscribes and renders the active
 * overlay with the right chrome based on its `kind`. The promise
 * returned resolves with the overlay's `onClose(result)` payload, or
 * rejects on cancel — same protocol regardless of overlay kind.
 *
 * Multiple overlays can stack (dialogs on top of sheets, wizards on top
 * of dialogs) — the controller maintains a stack and the host renders
 * each layer in z-order.
 */

export interface ActiveOverlay {
  /** Auto-assigned per open call; lets callers target a specific instance. */
  instanceId: string
  /** Registered overlay id (e.g. 'quick-contact'). */
  id: string
  /** Props passed to the registered component. */
  props: Record<string, any>
  resolve: (result: any) => void
  reject: (reason?: any) => void
}

type Listener = (stack: ActiveOverlay[]) => void

class _OverlayController {
  private stack: ActiveOverlay[] = []
  private listeners = new Set<Listener>()
  private counter = 0

  /**
   * Open an overlay. Returns a promise that resolves with whatever the
   * overlay passes to `close(result)`, or rejects when the user cancels.
   */
  open<T = any>(id: string, props: Record<string, any> = {}): Promise<T> {
    return new Promise((resolve, reject) => {
      const instanceId = `ov-${++this.counter}`
      this.stack.push({ instanceId, id, props, resolve, reject })
      this.notify()
    })
  }

  /** Close the top-most overlay by instanceId, resolving with `result`. */
  close(instanceId: string, result?: any): void {
    const idx = this.stack.findIndex((o) => o.instanceId === instanceId)
    if (idx === -1) return
    const [removed] = this.stack.splice(idx, 1)
    removed?.resolve(result)
    this.notify()
  }

  /** Cancel — reject the promise. The host calls this on outside-click /
   *  ESC / close button. */
  cancel(instanceId: string, reason?: any): void {
    const idx = this.stack.findIndex((o) => o.instanceId === instanceId)
    if (idx === -1) return
    const [removed] = this.stack.splice(idx, 1)
    removed?.reject(reason || new Error('Overlay cancelled'))
    this.notify()
  }

  /** Snapshot of the current stack — bottom of stack first. */
  getStack(): ActiveOverlay[] {
    return [...this.stack]
  }

  /** Subscribe — returns an unsubscribe function. */
  onChange(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    const snapshot = [...this.stack]
    for (const l of this.listeners) l(snapshot)
  }
}

export const Overlay = new _OverlayController()
