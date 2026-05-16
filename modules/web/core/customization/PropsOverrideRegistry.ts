/**
 * PropsOverrideRegistry — patches the default props passed to components
 * resolved via useComponent(). Lets manifests change behavior without
 * replacing the component itself.
 *
 * Example:
 *   "Always render ListView in compact mode for crm_leads"
 *   →  PropsOverrideRegistry.add({ key: 'view.list', scope: 'crm_leads',
 *        props: { dense: true } })
 *
 * Consumed by useComponent.tsx (see core/useComponent.tsx) which merges
 * any registered props before invoking the resolved component.
 */

export interface PropsOverrideEntry {
  sourceManifest: string
  key: string
  scope?: string
  props: Record<string, any>
  priority: number
}

class _PropsOverrideRegistry {
  private entries: PropsOverrideEntry[] = []

  /** Add a props override. Returns a cleanup function. */
  add(entry: PropsOverrideEntry): () => void {
    this.entries.push(entry)
    return () => {
      this.entries = this.entries.filter((e) => e !== entry)
    }
  }

  /** Remove all overrides registered by a manifest */
  clearManifest(manifestId: string): void {
    this.entries = this.entries.filter((e) => e.sourceManifest !== manifestId)
  }

  /**
   * Resolve merged props for a key (scope-aware). Highest priority wins
   * per individual prop key; scoped entries override global entries.
   */
  resolve(key: string, scope?: string): Record<string, any> {
    const matches = this.entries.filter((e) => {
      if (e.key !== key) return false
      if (e.scope && e.scope !== scope) return false
      return true
    })
    // Sort ascending by priority so higher overwrites lower
    matches.sort((a, b) => a.priority - b.priority)
    // Apply scoped last so scope wins over global
    const scopedFirst = matches.filter((e) => !e.scope)
    const scopedAfter = matches.filter((e) => !!e.scope)
    const merged: Record<string, any> = {}
    for (const m of [...scopedFirst, ...scopedAfter]) {
      Object.assign(merged, m.props)
    }
    return merged
  }

  list(): PropsOverrideEntry[] {
    return [...this.entries]
  }
}

export const PropsOverrideRegistry = new _PropsOverrideRegistry()
