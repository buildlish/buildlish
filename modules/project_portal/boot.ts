/**
 * Client-side boot — registers the portal shell with PersonaShellRegistry.
 *
 * Imported from the web entry point (e.g. main.tsx). Side-effect only.
 */
// PersonaShellRegistry lives in the web module's core path (not re-exported
// from the package root). Import directly so the symbol resolves cleanly.
import { PersonaShellRegistry } from '@buildlish/module-web/core/PersonaShellRegistry'
import { ProjectPortalShell } from './components/shells/ProjectPortalShell'

PersonaShellRegistry.register('project-portal', ProjectPortalShell, {
  label: 'Project portal',
  module: '@buildlish/module-project-portal',
})
