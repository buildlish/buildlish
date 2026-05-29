/**
 * Client-side mirror of the server's ModelRegistry.
 *
 * The server mounts every CRUD route at `/api/v1/<tableName>` — where
 * `<tableName>` is the snake_case prefixed key the model was registered
 * under (e.g. `acc_payment_terms`, `hr_employees`, `ops_sales_orders`).
 *
 * Menus and view definitions, however, identify models by JS *class
 * name* (`PaymentTerm`, `Employee`, `SalesOrder`) — that is the
 * documented convention. Without a lookup, the client previously
 * inferred the URL by stripping caps + pluralising, which silently 404s
 * for every prefixed-table module.
 *
 * This module fetches the class→table map once at boot and exposes a
 * synchronous lookup that `modelToEndpoint` consults before falling
 * back to the legacy heuristic. The cache is also primed in reverse so
 * `tableName → tableName` lookups stay no-op.
 */

let classToTable: Map<string, string> = new Map()
let knownTables: Set<string> = new Set()
let loaded = false
let loadingPromise: Promise<void> | null = null

interface RegisteredModel {
  className: string
  tableName: string
}

/**
 * Replace the cache with a fresh set of entries.
 * Exposed for tests and for callers that already have the data in hand.
 */
export function setModelRegistry(entries: RegisteredModel[]): void {
  classToTable = new Map()
  knownTables = new Set()
  for (const { className, tableName } of entries) {
    if (className) classToTable.set(className, tableName)
    if (tableName) knownTables.add(tableName)
  }
  loaded = true
}

/**
 * Synchronous lookup: class name → table name.
 * Returns undefined if the registry hasn't loaded yet or the class is unknown.
 */
export function getTableNameForClass(className: string): string | undefined {
  return classToTable.get(className)
}

/**
 * True when `name` matches a known registered table name.
 * Lets `modelToEndpoint` skip its heuristic for inputs that are already
 * valid endpoints.
 */
export function isKnownTableName(name: string): boolean {
  return knownTables.has(name)
}

export function isModelRegistryLoaded(): boolean {
  return loaded
}

/**
 * Fetch the registry from the server and populate the cache.
 * Idempotent: concurrent callers share the same in-flight request, and
 * subsequent calls after success are a no-op unless `force` is true.
 */
export async function loadModelRegistry(opts?: {
  token?: string
  force?: boolean
}): Promise<void> {
  if (loaded && !opts?.force) return
  if (loadingPromise && !opts?.force) return loadingPromise

  loadingPromise = (async () => {
    const headers: Record<string, string> = {
      // Tell the errorCapture fetch wrap to suppress 404 capture for
      // this URL — we expect 404 during the boot window and the retry
      // loop is what makes it eventually succeed. The wrap strips
      // this header before it goes over the wire.
      'x-silent-on-404': '1',
    }
    if (opts?.token) headers.Authorization = `Bearer ${opts.token}`

    // Retry with backoff: bootstrap fires this before ModuleLoader has
    // mounted /api/registered_models, so the first attempt routinely
    // hits the bare-Express 404. Without retry the registry stays
    // empty for the page lifetime and every prefixed-table URL 404s.
    const delays = [0, 500, 1500, 3000, 6000]
    try {
      for (let attempt = 0; attempt < delays.length; attempt++) {
        const delay = delays[attempt] ?? 0
        if (delay > 0) await new Promise(r => setTimeout(r, delay))
        try {
          const res = await fetch('/api/registered_models', { headers })
          if (!res.ok) throw new Error(`status ${res.status}`)
          const json = await res.json()
          const entries: RegisteredModel[] = json?.data ?? []
          setModelRegistry(entries)
          return
        } catch (e) {
          if (attempt === delays.length - 1) {
            console.warn('[modelRegistry] Failed to load registered models after retries:', e)
          }
        }
      }
    } finally {
      loadingPromise = null
    }
  })()

  return loadingPromise
}
