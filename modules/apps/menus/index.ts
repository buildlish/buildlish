import type { MenuDefinition } from '@buildlish/core'

/**
 * Apps Manager — install/uninstall surface.
 *
 * Structure: a single top-level group ("Manage") with one child
 * ("Browse apps"). The Navigation sidebar treats top-level GROUPS
 * (entries with children) as collapsible sections; top-level leaves
 * also render, but Navigation auto-navigates to the first leaf when
 * an app is opened — putting the entry inside a group makes that
 * auto-nav land on the ModuleManager view instead of bouncing to
 * the app-landing empty state.
 *
 * Apps is `system: true, loadOrder: first` so this menu is always
 * present even with nothing else installed — that's important
 * because this surface IS the way out of "No apps installed yet".
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Manage',
    code: 'apps_manage',
    icon: 'layout-grid',
    sequence: 0,
    children: [
      {
        name: 'Browse apps',
        code: 'apps_browser',
        icon: 'package-search',
        sequence: 0,
        metadata: { component: 'apps_browser', fullPage: true },
      },
    ],
  },
]

export default menus
