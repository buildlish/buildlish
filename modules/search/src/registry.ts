/**
 * Search registry — per-model `SearchableSpec` lookup, global symbol
 * backed so the ESM-via-multiple-paths hazard we hit with ModelRegistry
 * doesn't bite (same trick as customizationRegistry).
 *
 * Modules opt their models in via `registerSearchable(model, spec)`
 * during their own initialize(). The indexer and engine consult this
 * map to know what fields to project, what facets to extract, and
 * whether to compute embeddings.
 *
 * Reading the registry is read-only after boot in practice but the
 * `register` method stays open so hot-reload / Studio additions can
 * mutate at runtime without a process restart.
 */
import type { SearchableSpec } from './types.js'

const REG_KEY = Symbol.for('@buildlish/search.Registry')
type GlobalWithReg = typeof globalThis & { [REG_KEY]?: Map<string, SearchableSpec> }
const __g = globalThis as GlobalWithReg
const __reg: Map<string, SearchableSpec> =
  __g[REG_KEY] ?? (__g[REG_KEY] = new Map<string, SearchableSpec>())

export function registerSearchable(model: string, spec: SearchableSpec): void {
  if (!spec.fields || spec.fields.length === 0) {
    throw new Error(`SearchableSpec for "${model}" must declare at least one field`)
  }
  __reg.set(model, spec)
}

export function unregisterSearchable(model: string): void {
  __reg.delete(model)
}

export function getSearchable(model: string): SearchableSpec | undefined {
  return __reg.get(model)
}

export function listSearchableModels(): string[] {
  return Array.from(__reg.keys())
}
