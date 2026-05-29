/**
 * Confirm-Delete dialog — concrete example of defineDialog().
 *
 * Shows the universal Overlay API for non-form modals: register a
 * React component, get back a typed `.open()` handle. Cancel rejects
 * the promise; the component calls `close(true)` to resolve.
 *
 * Open it:
 *
 *   const ok = await confirmDelete.open({ count: ids.length }).catch(() => false)
 *   if (ok) doDelete()
 */
import React from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { defineDialog } from '@/core/define-sdk'
import type { OverlayComponentProps } from '@/core/define-sdk'

interface ConfirmDeleteProps extends OverlayComponentProps {
  count: number
  label?: string
}

const ConfirmDeleteBody: React.FC<ConfirmDeleteProps> = ({ count, label, close, cancel }) => (
  <div className="space-y-4">
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive shrink-0">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold">
          Delete {count === 1 ? `this ${label || 'record'}` : `${count} ${label || 'records'}`}?
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This can't be undone. Linked records will keep their references but lose the link.
        </p>
      </div>
    </div>
    <div className="flex items-center justify-end gap-2 pt-2">
      <Button variant="ghost" onClick={() => cancel()}>
        Cancel
      </Button>
      <Button
        variant="destructive"
        onClick={() => close(true)}
      >
        Delete {count === 1 ? '' : `${count}`}
      </Button>
    </div>
  </div>
)

export const confirmDelete = defineDialog<{ count: number; label?: string }, boolean>(
  'confirm-delete',
  ConfirmDeleteBody,
  { size: 'sm', dismissible: false },
)
