/**
 * Module-author extensions — concrete examples of every SDK primitive.
 *
 * Importing this file once at boot registers everything below. New
 * modules should follow the same pattern: a single import side-effect
 * registers their custom UI.
 */
import { defineAction } from '@/core/define-sdk'
import { quickContactWizard } from './quickContact'
import { confirmDelete } from './confirmDelete'
import { toast } from 'sonner'

// Re-export so callers can keep typed handles.
export { quickContactWizard, confirmDelete }

// ── Actions ───────────────────────────────────────────────────────────

/**
 * "New contact" — example action that opens a wizard. Becomes available
 * to the command palette and any toolbar that lists actions for the
 * `contacts` model.
 */
export const newContactAction = defineAction<{ id: string }>({
  id: 'contacts.new',
  label: 'New contact',
  icon: 'user-plus',
  shortcut: 'mod+shift+c',
  description: 'Quick-add a contact in a three-step wizard',
  group: 'Contacts',
  models: ['contacts'],
  run: () => quickContactWizard.open(),
})

/**
 * "Delete selected" — example action that composes the confirm dialog
 * with an API call. Demonstrates the await/cancel pattern: a rejected
 * overlay promise short-circuits the action cleanly.
 */
export const deleteContactsAction = defineAction<{ deleted: number }>({
  id: 'contacts.delete',
  label: 'Delete selected',
  icon: 'trash-2',
  description: 'Permanently delete the selected contacts',
  group: 'Contacts',
  models: ['contacts'],
  visible: (ctx) => !!ctx.ids && ctx.ids.length > 0,
  run: async (ctx) => {
    const ids = ctx.ids || []
    const confirmed = await confirmDelete
      .open({ count: ids.length, label: 'contact' })
      .catch(() => false)
    if (!confirmed) return { deleted: 0 }

    let deleted = 0
    for (const id of ids) {
      const res = await fetch(`/api/data/contacts/${id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (res.ok) deleted++
    }
    toast.success(`Deleted ${deleted} contact${deleted === 1 ? '' : 's'}`)
    return { deleted }
  },
})
