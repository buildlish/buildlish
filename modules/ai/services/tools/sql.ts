import { db } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'

/**
 * sql.* — raw SQL access, deliberately read-only.
 *
 * The query parser rejects anything that isn't a single SELECT (or
 * EXPLAIN) statement: no INSERT / UPDATE / DELETE / DROP / TRUNCATE,
 * no multi-statement, no DDL, no `; --` comment-out tricks. The
 * sql.* namespace is gated behind a `db:read_sql` permission scope
 * so an agent has to explicitly hold the grant to use it.
 *
 * Intended for analytics-style asks ("how many leads did we get
 * last week?") where read.list+aggregation in JS would be wasteful.
 */
export function registerSqlTools(): void {
  // ── sql.query ──────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'sql.query',
    description:
      'Run a read-only SQL SELECT against the workspace database. Use for analytics that read.list can\'t express (GROUP BY, JOINs, window functions). The query MUST be a single SELECT; anything else is rejected. Returns up to `limit` rows.',
    inputSchema: {
      type: 'object',
      properties: {
        sql:    { type: 'string', description: 'A single SELECT statement. No INSERT/UPDATE/DELETE/DDL.' },
        params: { type: 'array', description: 'Positional parameters (use $1 / $2 in the SQL).' },
        limit:  { type: 'integer', default: 200, maximum: 1000 },
      },
      required: ['sql'],
    },
    scope: ['db:read_sql'],
    async execute(args) {
      const raw = String(args.sql ?? '').trim()
      const safety = checkReadOnly(raw)
      if (!safety.ok) return { ok: false, error: safety.reason }

      // Apply a defensive LIMIT if the query doesn't already cap rows.
      const limit = clamp((args.limit as number) ?? 200, 1, 1000)
      const sql = hasLimit(raw) ? raw : `${raw.replace(/;$/, '')} LIMIT ${limit}`
      const params = Array.isArray(args.params) ? args.params : []

      try {
        const result: any = await (db as any).query(sql, params)
        const rows = result?.rows ?? result ?? []
        return {
          ok: true,
          summary: `${Array.isArray(rows) ? rows.length : 0} row${Array.isArray(rows) && rows.length === 1 ? '' : 's'} from sql.query`,
          data: { rows, sql, params },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── sql.explain ────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'sql.explain',
    description:
      'Return the Postgres query plan for a SELECT. Useful when sql.query is slow and you want to know which index is being used.',
    inputSchema: {
      type: 'object',
      properties: {
        sql:    { type: 'string', description: 'SELECT statement to explain.' },
        params: { type: 'array' },
        analyze: { type: 'boolean', default: false, description: 'When true, actually run the query (EXPLAIN ANALYZE).' },
      },
      required: ['sql'],
    },
    scope: ['db:read_sql'],
    async execute(args) {
      const raw = String(args.sql ?? '').trim()
      const safety = checkReadOnly(raw)
      if (!safety.ok) return { ok: false, error: safety.reason }
      const prefix = args.analyze ? 'EXPLAIN (ANALYZE, FORMAT TEXT)' : 'EXPLAIN (FORMAT TEXT)'
      try {
        const result: any = await (db as any).query(`${prefix} ${raw.replace(/;$/, '')}`, args.params || [])
        const rows = result?.rows ?? result ?? []
        const lines = (Array.isArray(rows) ? rows : []).map((r) => Object.values(r)[0]).join('\n')
        return { ok: true, summary: `query plan`, data: { plan: lines } }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}

// ── helpers ────────────────────────────────────────────────────────

/**
 * Returns `{ok: true}` only when `raw` is a single SELECT-family
 * statement. Catches the common bypasses:
 *
 *   • Multiple statements separated by `;`
 *   • Trailing INSERT/UPDATE/DELETE after `--` (comment-out tricks)
 *   • CTE wrappers around a write (`WITH x AS (UPDATE ... )`)
 *   • DDL (DROP/TRUNCATE/CREATE/ALTER/GRANT)
 */
function checkReadOnly(raw: string): { ok: true } | { ok: false; reason: string } {
  if (!raw) return { ok: false, reason: 'sql is empty' }
  // Strip line comments + block comments so they can't smuggle ops.
  const stripped = raw
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim()
    .replace(/;\s*$/, '')

  if (stripped.includes(';')) {
    return { ok: false, reason: 'Multi-statement SQL is not allowed.' }
  }
  const upper = stripped.toUpperCase()
  if (!/^\s*(SELECT|WITH|EXPLAIN)\b/.test(upper)) {
    return { ok: false, reason: 'Only SELECT / WITH / EXPLAIN queries are allowed.' }
  }
  // Even inside a CTE, no write verbs.
  if (/\b(INSERT|UPDATE|DELETE|MERGE|TRUNCATE|DROP|ALTER|CREATE|GRANT|REVOKE|VACUUM|COPY|CALL|DO|LISTEN|NOTIFY)\b/.test(upper)) {
    return { ok: false, reason: 'Write or DDL statements are not allowed in sql.query.' }
  }
  return { ok: true }
}

function hasLimit(sql: string): boolean {
  return /\bLIMIT\s+\d+\b/i.test(sql)
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}
