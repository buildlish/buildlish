import type { MenuDefinition } from '@buildlish/core'

/**
 * The portal shell is self-contained (its own header + side nav) so it
 * doesn't need to inject anything into the admin AppLauncher / menu
 * system. This export exists for symmetry with other modules — adding
 * future admin-side controls (e.g. a "Portal settings" menu under
 * Administration) would happen here.
 */
export const menus: MenuDefinition[] = []
