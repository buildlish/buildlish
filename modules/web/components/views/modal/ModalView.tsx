import React from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { FormView } from '../form/FormView'
import { useTranslation } from '@/lib/i18n'

interface ModalViewProps {
  definition: any
  token: string
  /** Record id if editing; omitted for create mode. */
  recordId?: string
  /** Controlled open state. When omitted, defaults to true and the
   *  user can dismiss via the close button (then onClose fires). */
  open?: boolean
  /** Called when the user dismisses the dialog. */
  onClose?: () => void
  /** Called after a successful save with the saved record id. */
  onSaved?: (recordId: string) => void
}

/**
 * ModalView — a Form view wrapped in a Dialog. Common use cases:
 *
 *   • Quick-create from a list / kanban row ("+ Add" without leaving
 *     the screen).
 *   • Side actions like "edit price" that don't justify a full page.
 *   • Bulk-action confirmation forms.
 *
 * Definition contract is identical to a form view — `fields`, `layout`,
 * `groups`, `model`. The renderer extracts a few extras:
 *
 *   definition.title       — overrides the default dialog title
 *   definition.description — subtitle shown below the title
 *   definition.size        — 'sm' | 'md' | 'lg' | 'xl' | 'full'
 *
 * Sizing maps to dialog max-widths so the same view definition can
 * render either as a full page (via FormView) or compactly here.
 */
const SIZE_CLASS: Record<string, string> = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
  xl: 'max-w-6xl',
  full: 'max-w-[95vw]',
}

export const ModalView: React.FC<ModalViewProps> = ({
  definition,
  token,
  recordId,
  open = true,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation()
  const size = (definition?.size as keyof typeof SIZE_CLASS) || 'md'
  const sizeClass = SIZE_CLASS[size] || SIZE_CLASS.md
  const titleKey = definition?.title || definition?.name || 'base.view.untitled'
  const description = definition?.description

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent className={`${sizeClass} max-h-[90vh] overflow-hidden flex flex-col`}>
        <DialogHeader>
          <DialogTitle>{t(titleKey)}</DialogTitle>
          {description && <DialogDescription>{t(description)}</DialogDescription>}
        </DialogHeader>
        <div className="flex-1 overflow-y-auto -mx-6 px-6">
          {/*
            FormView already owns submit / validation / dirty tracking.
            We pass `embedded` so it knows to suppress its own top bar
            (the dialog already has the title) and to call onSaved
            instead of navigating.
          */}
          {/*
            FormView's public props don't yet include `embedded` /
            `onSaved` — we pass them via spread so the upgrade path is
            non-breaking: when FormView learns to honor them it works,
            until then it ignores extra keys. The dialog closes via
            onBack today; once onSaved lands, the upstream success path
            can wire the saved id back through onClose / onSaved.
          */}
          <FormView
            {...({
              definition,
              token,
              recordId,
              mode: recordId ? 'edit' : 'create',
              embedded: true,
              onSaved: (id: string) => {
                onSaved?.(id)
                onClose?.()
              },
              onBack: onClose,
            } as any)}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ModalView
