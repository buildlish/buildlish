/**
 * Search module — public contract.
 *
 * `SearchableSpec` is what an owning module declares for its model
 * to participate in search. It's a plain object passed at indexer
 * call time (or registered once at boot via `registerSearchable`)
 * — no decorator magic, no static hidden state. That keeps the
 * surface easy to read in module code and easy to test.
 */

export interface SearchableSpec {
  /** Which fields contribute to the keyword body. */
  fields: string[]

  /** Field used for `title` in results. Defaults to the first
   *  string-typed field in `fields` if not set. */
  titleField?: string

  /** Field used for the snippet preview. Defaults to a truncated
   *  join of `fields` if not set. */
  snippetField?: string

  /** Field that holds an icon name (lucide-style). Falls back to a
   *  per-model default supplied by the caller. */
  iconField?: string

  /** Build the canonical record URL. Receives the source row, returns
   *  a path like `/contacts/123`. Used for click-through in the UI. */
  urlFor?: (row: any) => string | null | undefined

  /** Optional facet extractor — receives the source row, returns a
   *  flat object of facet → value. Common pattern:
   *  `{ status: row.status, category: row.category, owner: row.ownerId }`.
   *  Facet filters pass through to the query as exact-match terms. */
  facets?: (row: any) => Record<string, any> | null | undefined

  /** Static row-level boost. Higher floats earlier in mixed results.
   *  Default 1.0. Most consumers should leave this; per-query boosts
   *  (recency, ownership) live in the engine. */
  boost?: (row: any) => number | undefined

  /** Whether to compute embeddings for this model. Off by default
   *  because embeddings cost an LLM call per write. Turn on for
   *  user-facing text (notes, descriptions, doc bodies) where
   *  semantic search noticeably improves UX. */
  embed?: boolean
}

export type SearchMode = 'keyword' | 'semantic' | 'hybrid'

export interface SearchQuery {
  q: string
  /** Restrict to a list of source models. Empty = search across all. */
  models?: string[]
  /** AND-equal filters on the facets emitted by `SearchableSpec.facets`. */
  facets?: Record<string, any>
  mode?: SearchMode
  limit?: number
  offset?: number
}

export interface SearchHit {
  id: string                  // search_index row id
  model: string               // source model table name
  recordId: string            // source record id
  title?: string
  snippet?: string
  url?: string
  icon?: string
  score: number               // composite score; descending sort
  facets?: Record<string, any>
}
