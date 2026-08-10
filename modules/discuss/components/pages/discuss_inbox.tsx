'use client'

/**
 * `discuss_inbox` page wrapper — picked up by `pageRegistry` via the
 * Vite glob (`modules/*\/components/pages/*.tsx`). The filename
 * (without extension) IS the component id that menu manifests
 * reference via `metadata: { component: 'discuss_inbox', fullPage: true }`.
 *
 * Thin re-export: the actual UI lives in `views/inbox.tsx` so it
 * can be reused from other hosts. This file's only job is to make
 * the component discoverable by the shell.
 */
import { InboxView } from '../../views/inbox'

export default InboxView
export const fullPage = true
