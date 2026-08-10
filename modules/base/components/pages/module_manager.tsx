/**
 * Compat shim: the canonical Apps surface lives in
 * `@buildlish/module-apps` now (see modules/apps/components/pages/
 * apps_browser.tsx). A legacy menu entry in modules/base/menus/index.ts
 * binds the component name `module_manager` to this file, so we
 * re-export the apps-module component from here to keep that menu
 * working without forcing every workspace to update at once.
 *
 * Once that base menu entry is removed, this file can be deleted.
 */
export { ModuleManager as default } from '../../../apps/components/modules/ModuleManager'
