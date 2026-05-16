/**
 * ClassOverrideManager — applies Tailwind class overrides to any rendered
 * component by injecting a runtime <style> tag with CSS attribute selectors.
 *
 * Strategy: we don't try to mutate React props (impossible without source
 * access). Instead we attach a `data-class-override="<hash>"` attribute via
 * a MutationObserver and inject CSS that applies the override classes
 * through the `@apply` mechanism using utility-class composition.
 *
 * For simple "add classes to all elements matching X" we use the
 * `data-component-key` attribute that ComponentRegistry already adds via
 * useComponent(). Tailwind classes that need element-level application
 * are added via a runtime classList.add() inside the observer.
 *
 * This module is intentionally simple — the heavy lifting is in
 * SelectorMatcher.ts (for finding elements by component key + sub-selector).
 */

export interface ClassOverrideEntry {
  sourceManifest: string
  key: string
  scope?: string
  selector?: string
  mode: 'add' | 'remove' | 'replace'
  classes: string
}

class _ClassOverrideManager {
  private entries: ClassOverrideEntry[] = []
  private observer: MutationObserver | null = null
  private started = false

  /** Add a new class override. Returns a cleanup function. */
  add(entry: ClassOverrideEntry): () => void {
    this.entries.push(entry)
    this.ensureObserver()
    this.applyAll()
    return () => {
      this.entries = this.entries.filter((e) => e !== entry)
      this.applyAll()
    }
  }

  /** Remove all overrides from a given manifest */
  clearManifest(manifestId: string): void {
    this.entries = this.entries.filter((e) => e.sourceManifest !== manifestId)
    this.applyAll()
  }

  /** List all current entries (for debugging / UI) */
  list(): ClassOverrideEntry[] {
    return [...this.entries]
  }

  // ─── Internals ────────────────────────────────────────────

  private ensureObserver(): void {
    if (this.started || typeof window === 'undefined') return
    this.observer = new MutationObserver(() => this.applyAll())
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-component-key', 'class'],
    })
    this.started = true
  }

  private applyAll(): void {
    if (typeof document === 'undefined') return

    for (const entry of this.entries) {
      const selector = this.buildSelector(entry)
      let elements: Element[] = []
      try {
        elements = Array.from(document.querySelectorAll(selector))
      } catch {
        // Invalid selector — skip
        continue
      }

      const classList = entry.classes.split(/\s+/).filter(Boolean)

      for (const el of elements) {
        switch (entry.mode) {
          case 'add':
            for (const cls of classList) el.classList.add(cls)
            break
          case 'remove':
            for (const cls of classList) el.classList.remove(cls)
            break
          case 'replace':
            // Strip existing className and apply only the new ones
            el.className = classList.join(' ')
            break
        }
      }
    }
  }

  private buildSelector(entry: ClassOverrideEntry): string {
    const keyAttr = `[data-component-key="${entry.key}"]`
    const scopeAttr = entry.scope ? `[data-model="${entry.scope}"]` : ''
    const base = `${keyAttr}${scopeAttr}`
    return entry.selector ? `${base} ${entry.selector}` : base
  }

  /** Disconnect observer (testing/teardown) */
  dispose(): void {
    if (this.observer) {
      this.observer.disconnect()
      this.observer = null
    }
    this.entries = []
    this.started = false
  }
}

export const ClassOverrideManager = new _ClassOverrideManager()
