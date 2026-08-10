'use client'

/**
 * `yahya_build_mode` page wrapper. Picked up by `pageRegistry`
 * Vite glob; menu manifest references this via
 * `metadata: { component: 'yahya_build_mode', fullPage: true }`.
 *
 * The full IDE shell (artifact browser + editor + preview pane
 * with type-check / test / console tabs) lives in
 * `views/build_mode.tsx`.
 */
import { BuildModeView } from '../../views/build_mode'

export default BuildModeView
export const fullPage = true
