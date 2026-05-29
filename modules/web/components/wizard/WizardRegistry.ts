import type { WizardDefinition } from './types'

/**
 * WizardRegistry — id → WizardDefinition. defineWizard() registers here
 * AND mirrors the wizard as a component under ComponentRegistry key
 * `wizard.<id>`, so a customization module can swap the entire wizard
 * implementation per-tenant/persona without unregistering this one.
 *
 * Kept as a simple Map (no React) so non-React callers (server-action
 * protocol, deep-link handlers) can resolve definitions too.
 */
class _WizardRegistry {
  private byId = new Map<string, WizardDefinition>()

  register(def: WizardDefinition): void {
    if (this.byId.has(def.id)) {
      console.warn(`[WizardRegistry] Overwriting existing wizard "${def.id}"`)
    }
    this.byId.set(def.id, def)
  }

  get(id: string): WizardDefinition | undefined {
    return this.byId.get(id)
  }

  list(): WizardDefinition[] {
    return Array.from(this.byId.values())
  }

  has(id: string): boolean {
    return this.byId.has(id)
  }
}

export const WizardRegistry = new _WizardRegistry()
