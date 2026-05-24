import { ComponentType } from 'react'

/**
 * PersonaShellRegistry — Maps a persona's `shellCode` to the React shell
 * component that should wrap an authenticated user matching that persona.
 *
 * Every module that ships a frontend audience experience (admin console,
 * customer portal, dealer storefront, kiosk view) registers its shell
 * here at boot:
 *
 *   PersonaShellRegistry.register('admin',  AdminShell)
 *   PersonaShellRegistry.register('portal', PortalShell)
 *   PersonaShellRegistry.register('kiosk',  KioskShell)
 *
 * The frontend reads `user.personaShellCode` (injected into the JWT by
 * the backend's PersonaResolver) and looks up the matching component.
 * If nothing matches — module uninstalled, persona misconfigured, brand
 * new install — the caller falls back to the diagnostic shell so the
 * operator gets a clear "no shell registered for code X" screen instead
 * of a blank page or a crash.
 *
 * Why a separate registry instead of piggybacking on ComponentRegistry?
 *   - Shells are coarse, top-level UIs (a whole AppShell), not per-view
 *     overrides. The lookup contract is "shellCode → component", not
 *     "key + scope + persona".
 *   - Modules can introspect what shells are available without scanning
 *     the override namespace.
 *   - Diagnostic UX: we can list all registered codes when none match.
 *
 * Modules can still override an individual shell's children (the header,
 * the sidebar, a specific view) through ComponentRegistry's persona
 * scope (`view.list:projects:persona:dealer`). PersonaShellRegistry only
 * decides which *outer* shell mounts.
 */

export interface ShellRegistration {
  code: string
  component: ComponentType<any>
  /** Optional human-readable label shown in admin tooling. */
  label?: string
  /** Module that registered this shell — useful for the diagnostic
   *  fallback when the operator needs to know who owns it. */
  module?: string
}

class _PersonaShellRegistry {
  private shells = new Map<string, ShellRegistration>()

  /** Register a shell. Last writer wins so modules can intentionally
   *  override another module's shell when both happen to claim the
   *  same code (e.g. a SaaS skin replacing the default admin shell). */
  register(
    code: string,
    component: ComponentType<any>,
    options?: { label?: string; module?: string },
  ): void {
    this.shells.set(code, {
      code,
      component,
      label: options?.label,
      module: options?.module,
    })
  }

  /** Resolve a shell component by its code. Returns undefined when no
   *  shell is registered — caller is expected to render the diagnostic
   *  fallback. */
  resolve(code: string | null | undefined): ComponentType<any> | undefined {
    if (!code) return undefined
    return this.shells.get(code)?.component
  }

  /** Full registration metadata for a code (used by the diagnostic
   *  shell to display "registered by module X"). */
  inspect(code: string): ShellRegistration | undefined {
    return this.shells.get(code)
  }

  /** List every registered shell — diagnostic / admin tooling. */
  list(): ShellRegistration[] {
    return Array.from(this.shells.values()).sort((a, b) =>
      a.code.localeCompare(b.code),
    )
  }

  has(code: string): boolean {
    return this.shells.has(code)
  }

  /** Test-only reset. */
  reset(): void {
    this.shells.clear()
  }
}

export const PersonaShellRegistry = new _PersonaShellRegistry()
