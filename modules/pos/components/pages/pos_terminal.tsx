'use client'

/**
 * Page wrapper for the POS terminal. Auto-discovered by
 * `pageRegistry` Vite glob. Menu manifest references via
 * `metadata: { component: 'pos_terminal', fullPage: true }`.
 *
 * Full-page intentional — the POS is a kiosk surface and
 * shouldn't share screen real estate with the admin sidebar.
 */
import { POSTerminalView } from '../../views/terminal'

export default POSTerminalView
export const fullPage = true
