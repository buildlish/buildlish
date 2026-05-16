/**
 * Customization system — the persistent layer on top of ComponentRegistry
 * that lets users replace, extend, restyle, and re-prop any UI element
 * via a portable JSON manifest, with no code changes.
 *
 * Public API:
 *
 *   import {
 *     CustomizationManifest,
 *     VariantLibrary,
 *     applyManifests,
 *     applyManifest,
 *     revertManifest,
 *     ClassOverrideManager,
 *     PropsOverrideRegistry,
 *     registerWrapperRecipe,
 *     listWrapperRecipes,
 *   } from '@/core/customization'
 */

export * from './types'
export { VariantLibrary } from './VariantLibrary'
export { ClassOverrideManager } from './ClassOverrideManager'
export type { ClassOverrideEntry } from './ClassOverrideManager'
export { PropsOverrideRegistry } from './PropsOverrideRegistry'
export type { PropsOverrideEntry } from './PropsOverrideRegistry'
export { buildWrapper, registerWrapperRecipe, listWrapperRecipes } from './wrappers'
export {
  applyManifests,
  applyManifest,
  revertManifest,
  listAppliedManifests,
} from './CustomizationLoader'
