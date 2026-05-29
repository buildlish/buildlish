/**
 * OverlayHost — mounted once near the app root. Subscribes to the
 * OverlayController stack and renders each active overlay with the
 * chrome (Dialog / Sheet / Wizard) matching its registered `kind`.
 *
 * Stack semantics — multiple overlays can be open at once. Each entry
 * is keyed by `instanceId` so a sheet stays mounted while a wizard
 * opens on top of it. Outside-click / ESC dismiss the top-most overlay.
 */

import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { Overlay, type ActiveOverlay } from './OverlayController'
import { OverlayRegistry } from './OverlayRegistry'
import { WizardRegistry } from '@/components/wizard/WizardRegistry'
import { Wizard } from '@/components/wizard/Wizard'
import { useToken } from '@/core/AppContext'

const DIALOG_SIZE: Record<string, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-2xl',
  lg: 'sm:max-w-4xl',
  xl: 'sm:max-w-6xl',
}

const SHEET_SIZE: Record<string, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-2xl',
}

export const OverlayHost: React.FC = () => {
  const [stack, setStack] = useState<ActiveOverlay[]>(Overlay.getStack())

  useEffect(() => {
    return Overlay.onChange(setStack)
  }, [])

  return (
    <>
      {stack.map((entry) => (
        <OverlayLayer key={entry.instanceId} entry={entry} />
      ))}
    </>
  )
}

const OverlayLayer: React.FC<{ entry: ActiveOverlay }> = ({ entry }) => {
  const token = useToken() || ''

  // Wizards resolve from WizardRegistry — they're a special overlay kind
  // because their config is much richer than a single component.
  const wizardDef = WizardRegistry.get(entry.id)
  const reg = OverlayRegistry.get(entry.id)

  if (!reg && !wizardDef) {
    console.warn(`[OverlayHost] No overlay or wizard registered with id "${entry.id}"`)
    // Cancel so the caller's promise rejects instead of hanging forever.
    queueMicrotask(() => Overlay.cancel(entry.instanceId, new Error(`Unknown overlay: ${entry.id}`)))
    return null
  }

  // ── Wizard kind ─────────────────────────────────────────────────────
  if (wizardDef) {
    return (
      <Wizard
        definition={wizardDef}
        open={true}
        onOpenChange={(o) => { if (!o) Overlay.cancel(entry.instanceId) }}
        token={token}
        initialData={entry.props}
        onFinish={(result) => Overlay.close(entry.instanceId, result)}
        onCancel={() => Overlay.cancel(entry.instanceId)}
      />
    )
  }

  // From here on, `reg` is guaranteed because !wizardDef means it must exist.
  const r = reg!
  const Comp = r.component
  if (!Comp) {
    console.warn(`[OverlayHost] Overlay "${entry.id}" missing component`)
    return null
  }
  const dismissible = r.dismissible !== false

  const close = (result?: any) => Overlay.close(entry.instanceId, result)
  const cancel = (reason?: any) => Overlay.cancel(entry.instanceId, reason)
  const childProps: any = { ...entry.props, close, cancel }

  switch (r.kind) {
    case 'dialog': {
      return (
        <Dialog
          open
          onOpenChange={(o) => { if (!o && dismissible) cancel() }}
        >
          <DialogContent
            className={cn(DIALOG_SIZE[r.size || 'md'])}
            onInteractOutside={(e) => { if (!dismissible) e.preventDefault() }}
            onEscapeKeyDown={(e) => { if (!dismissible) e.preventDefault() }}
          >
            <DialogHeader className="sr-only">
              <DialogTitle>{r.id}</DialogTitle>
            </DialogHeader>
            <Comp {...childProps} />
          </DialogContent>
        </Dialog>
      )
    }

    case 'sheet': {
      return (
        <Sheet open onOpenChange={(o) => { if (!o && dismissible) cancel() }}>
          <SheetContent
            side={r.side || 'right'}
            className={cn(SHEET_SIZE[r.size || 'md'])}
            onInteractOutside={(e) => { if (!dismissible) e.preventDefault() }}
            onEscapeKeyDown={(e) => { if (!dismissible) e.preventDefault() }}
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{r.id}</SheetTitle>
            </SheetHeader>
            <Comp {...childProps} />
          </SheetContent>
        </Sheet>
      )
    }

    case 'fullscreen': {
      // Inline full-screen surface — no chrome. The component is
      // responsible for its own close affordance.
      return (
        <div className="fixed inset-0 z-50 bg-background animate-in fade-in duration-150">
          <Comp {...childProps} />
        </div>
      )
    }

    case 'popover': {
      // Popovers from the controller are programmatic (no anchor) → we
      // render them as a centered floating panel rather than the
      // anchored Radix Popover (which requires a trigger element).
      return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-transparent"
          onClick={() => { if (dismissible) cancel() }}
        >
          <div
            className="rounded-xl border bg-popover text-popover-foreground shadow-xl p-3 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <Comp {...childProps} />
          </div>
        </div>
      )
    }

    default: {
      console.warn(`[OverlayHost] Unknown overlay kind: ${(r as any).kind}`)
      return null
    }
  }
}
