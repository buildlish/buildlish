/**
 * StarterPromptRegistry — the source of truth for AssistantPanel
 * empty-state suggestions.
 *
 * Replaces the hardcoded SECTIONS array that used to live in
 * `WelcomeCard.tsx`. Prompts are contributed by modules via the
 * same `ai/` subfolder convention skills, agents, and policies
 * already use:
 *
 *   modules/{code}/ai/prompts.ts
 *     → export default StarterPrompt[]   (or `export const prompts = [...]`)
 *
 * Discovery happens at boot through `SkillRegistry.discoverAll()`,
 * which calls `registerPrompts()` per module. Prompts come back
 * grouped by `section` so the panel's category labels (Suggested /
 * Build / Search / Reports / etc.) are also data-driven instead of
 * being baked into the component.
 *
 * Nothing in the runtime hardcodes prompts. When zero modules
 * contribute, the assistant renders a clean empty hero — exactly
 * the "no fake suggestions" behaviour the welcome surface should
 * have by default.
 */

export interface StarterPrompt {
  /** Stable identifier so the UI can dedupe across hot reloads. */
  id: string

  /** Text rendered in the suggestion row + sent to the assistant when
   *  the user clicks it. Keep short — single line, no markdown. */
  label: string

  /** Section heading the prompt clusters under. Common values today:
   *  'Suggested' / 'Build' / 'Search' / 'Reports'. The panel renders
   *  whatever string the module supplies, in stable section-order. */
  section: string

  /** Optional lucide-react icon name (e.g. 'sparkles', 'workflow').
   *  Resolved by the panel at render time via the existing icon map;
   *  unknown names fall back to a neutral icon. */
  icon?: string

  /** Optional badge — surfaces "New" / "Beta" labels next to the row. */
  badge?: 'New' | 'Beta'

  /** Optional ordering within a section. Lower = earlier. Defaults to
   *  the module's natural file order when omitted. */
  order?: number

  /** When set, the prompt only shows to users whose persona matches.
   *  Empty / undefined = show to everyone. Lets the sales-pack
   *  contribute "Summarise the pipeline" without it appearing for
   *  accounting users. */
  personas?: string[]

  /** When set, the prompt only shows when the named module is loaded.
   *  Lets modules safely reference each other's capabilities ("Create
   *  a workflow that emails me overdue invoices" needs both
   *  `workflow` and `invoicing`). */
  requiresModules?: string[]
}

export class StarterPromptRegistry {
  // Per-module so a hot-reload / module-uninstall clears only that
  // module's prompts rather than the whole registry.
  private static byModule = new Map<string, StarterPrompt[]>()

  /**
   * Register the prompts contributed by one module. Idempotent —
   * calling again with the same module code replaces the previous
   * set. Called from SkillRegistry.discoverAll().
   */
  static registerPrompts(moduleCode: string, prompts: StarterPrompt[]): void {
    this.byModule.set(moduleCode, prompts.filter(Boolean))
  }

  /**
   * Drop one module's prompts. Used by the module uninstall flow.
   */
  static clearModule(moduleCode: string): void {
    this.byModule.delete(moduleCode)
  }

  /**
   * Return every registered prompt, grouped by section, ready for the
   * AssistantPanel to render. Persona + module filters apply here so
   * the caller doesn't have to filter again.
   *
   * Section order: stable insertion order — whichever module first
   * declared a section name keeps that section's position. Within a
   * section, prompts sort by `order` then by id.
   */
  static list(filter: { persona?: string; loadedModules?: Set<string> | string[] } = {}): Array<{
    section: string
    items: StarterPrompt[]
  }> {
    const loaded = filter.loadedModules instanceof Set
      ? filter.loadedModules
      : new Set(filter.loadedModules || [])

    // Flatten with provenance so persona / module-requirement filters
    // can short-circuit before we touch the section bucket.
    const flat: StarterPrompt[] = []
    for (const list of this.byModule.values()) flat.push(...list)

    const filtered = flat.filter(p => {
      if (filter.persona && p.personas?.length && !p.personas.includes(filter.persona)) {
        return false
      }
      if (p.requiresModules?.length) {
        // Empty `loaded` set means "we don't know which modules are
        // loaded, so don't gate on this". Treat that as permissive.
        if (loaded.size > 0 && !p.requiresModules.every(m => loaded.has(m))) {
          return false
        }
      }
      return true
    })

    const sections = new Map<string, StarterPrompt[]>()
    for (const p of filtered) {
      const arr = sections.get(p.section) || []
      arr.push(p)
      sections.set(p.section, arr)
    }
    for (const arr of sections.values()) {
      arr.sort((a, b) => {
        const ao = a.order ?? Number.MAX_SAFE_INTEGER
        const bo = b.order ?? Number.MAX_SAFE_INTEGER
        return ao !== bo ? ao - bo : a.id.localeCompare(b.id)
      })
    }
    return Array.from(sections, ([section, items]) => ({ section, items }))
  }

  /**
   * Diagnostic helper: which modules have registered prompts.
   */
  static contributors(): string[] {
    return Array.from(this.byModule.keys())
  }
}
