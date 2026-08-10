import type { MenuDefinition } from '@buildlish/core'

/**
 * Umbrella HRMS navigation — intentionally empty.
 *
 * HRMS is a container module (`application: false`, `submodules: true`)
 * that scans `./modules/` and boots each sub-module as its own
 * first-class app on the launcher. Each sub-module ships its own
 * `menus/index.ts`, so the umbrella has nothing to render.
 *
 * If you want a unified HRMS landing sidebar back later, restore the
 * category-grouped tree from git history and set `application: true`
 * on this module's manifest.json.
 */
export const menus: MenuDefinition[] = []
