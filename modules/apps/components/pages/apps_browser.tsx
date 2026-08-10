/**
 * Apps Browser — install/uninstall surface for application modules.
 *
 * The heavy lifting lives in <ModuleManager/> (sibling components/
 * directory), which knows how to fetch /api/modules, group by
 * category, run install/uninstall, and surface validation reports.
 *
 * This page exists because of the pageRegistry — it auto-discovers
 * `modules/<m>/components/pages/<name>.tsx` and binds the filename
 * to a menu's `metadata.component`. The matching menu entry lives
 * in `modules/apps/menus/index.ts` and is loaded by the apps
 * module (`system: true, loadOrder: first`) so this is reachable
 * even in a clean install with nothing else turned on.
 *
 * `fullPage = true` tells AppShellContent to skip its padding +
 * scroll wrapper because ModuleManager owns its own chrome (search
 * input, category chips, grid).
 */
import React from 'react'
import { ModuleManager } from '../modules/ModuleManager'

export const fullPage = true

interface AppsBrowserProps {
  token: string
}

const AppsBrowserPage: React.FC<AppsBrowserProps> = ({ token }) => {
  return <ModuleManager token={token} />
}

export default AppsBrowserPage
