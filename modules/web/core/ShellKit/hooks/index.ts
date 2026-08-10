export { useWorkbenchStore } from './useWorkbenchStore'
export type { WorkbenchState, ViewToolbarState } from './useWorkbenchStore'
export {
  useShellPrefs,
  loadLayoutPrefs,
  persistLayoutPrefs,
  hydrateLayoutFromServer,
  DEFAULT_LAYOUT,
  DENSITIES,
} from './useShellPrefs'
export type { LayoutPrefs, SidebarPosition, TopBarMode, Density } from './useShellPrefs'
