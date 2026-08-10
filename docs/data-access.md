# Data access — DB connections & list pagination

How the gateway talks to Postgres, and how list endpoints handle limits.
Read this before adding a new pool, raising a limit, or wondering why a
client only got back 500 rows out of 1300.

---

## 1. Database connections

Two pools, both pure `pg.Pool` instances. Both are created lazily and
shared process-wide.

| Pool | File | When |
| --- | --- | --- |
| **System pool** | [`packages/core/src/database/connection.ts`](../packages/core/src/database/connection.ts) (`db`) | Default — single-DB mode, control-plane queries (modules, tenant registry, anything not tenant-scoped). |
| **Tenant pool** | [`packages/core/src/database/TenantPoolManager.ts`](../packages/core/src/database/TenantPoolManager.ts) (`tenantDb`) | Database-per-tenant mode — one pool per tenant, keyed by `tenantId`. |

`tenantDb` resolves to the right pool from `TenantContext.getTenantId()`
on every query. If the tenant strategy is `single`, fall back to the
system pool — never spin a new one inline.

### Config keys

| Env var | Default | What it controls |
| --- | --- | --- |
| `DATABASE_URL` | _required_ | Postgres DSN. |
| `DATABASE_POOL_SIZE` | `20` | `max` connections per pool. Applies to both system and tenant pools. |
| `DATABASE_CONN_TIMEOUT_MS` | `30000` (dev / non-Supabase), `10000` (Supabase) | How long a pending `pool.connect()` waits before throwing `Connection terminated due to connection timeout`. |
| `TENANT_MAX_POOLS` | `50` | LRU cap on simultaneous tenant pools. Idle pools beyond this are drained. |

### Why the timeout is 30s by default

When the gateway boots, 80+ modules each seed their menus/views/data in
parallel. That briefly queues >20 concurrent queries against the pool.
The historical 2s / 5s timeout was returning 500s to the first user
requests after a `tsx-watch` restart (the user sees: `/api/v1/modules`
500, `/api/v1/app_categories` 500, then everything recovers). A 30s wait
lets the burst drain before failing.

In production, set `DATABASE_CONN_TIMEOUT_MS=2000` if you'd rather
fast-fail than queue — the trade-off is yours.

### When connections leak

Symptoms: `pg_stat_activity` keeps climbing, eventually hitting
`max_connections` (Postgres default 100). Most likely cause: a code path
called `pool.connect()` directly to get a `Client` and forgot to
`client.release()`. Two rules:

1. **Use `pool.query()`** whenever possible — it acquires + releases
   automatically.
2. If you need a client (e.g. for `BEGIN`/`COMMIT`), wrap it:

   ```ts
   const client = await pool.connect()
   try {
     await client.query('BEGIN')
     // …
     await client.query('COMMIT')
   } catch (e) {
     await client.query('ROLLBACK')
     throw e
   } finally {
     client.release()   // ← never skip
   }
   ```

### Quick diagnostics

```sql
-- How many connections are live?
SELECT COUNT(*), state FROM pg_stat_activity
 WHERE datname = 'buildlish'
 GROUP BY state;

-- What's the cap?
SHOW max_connections;
```

If `total` ≈ `max_connections` and the gateway is logging
`Connection terminated due to connection timeout`, you're saturated —
not blocked. Either raise `DATABASE_POOL_SIZE` (after raising Postgres
`max_connections`), find the leak, or shorten query duration.

---

## 2. List endpoint pagination

The auto-generated CRUD list handler lives at
[`packages/core/src/api/handlers/list.ts`](../packages/core/src/api/handlers/list.ts).
Every `GET /api/v1/<table>` flows through it.

### Limit semantics

| `?limit=` | Behavior |
| --- | --- |
| _omitted_ | Defaults to `options.defaultLimit` (`20`). |
| `?limit=50` | Paginates with `LIMIT 50 OFFSET (page-1)*50`. |
| **`?limit=0`** | **Unbounded — no `LIMIT` clause sent to Postgres.** |
| `?limit=-1` | Same as `0` (any non-positive). |

Other params (`?page=`, `?sort=`, `?domain=`) work as you'd expect.

### When to use `limit=0`

Only for surfaces that legitimately need the whole table in a single
trip and where the row count is bounded by humans — menus, app
categories, registered services. Two rules of thumb:

- **Bounded by humans:** menus (one per UI surface), apps (one per
  installed module), categories (one per app category). Hundreds, max.
- **Unbounded by data:** invoices, log_messages, audit_events. Never
  use `limit=0` here — paginate.

### Cursor vs offset

Either pass `?page=N&limit=K` for classic offset pagination, or
`?cursor_after=<id>&limit=K` for cursor mode (stable ordering on `id`).
Cursor mode silently caps `limit` at 100; offset mode does not (the
`limit=0` escape hatch only applies to offset mode).

### The menus story — why this gate exists

Background: every list endpoint historically defaulted to `limit=20`
unless overridden. The navigation sidebar passed `limit=500`, which was
fine until total menu count crossed 500 and rows started silently
truncating — accounting modules would install but only one or two menu
items would render. The diagnostic flow that found this:

```sql
SELECT COUNT(*) FROM menus WHERE is_active = true;   -- 1302
```

vs. the URL: `/api/v1/menus?limit=500&...`. First 500 by `sequence`
came back, the rest were quietly dropped. The launcher rail and command
palette had the same hardcoded `500`.

All four menu surfaces now use `limit=0`:

- [`modules/web/components/layout/Navigation.tsx`](../modules/web/components/layout/Navigation.tsx) — sidebar
- [`modules/web/components/layout/HeaderNavigation.tsx`](../modules/web/components/layout/HeaderNavigation.tsx) — top bar (two fetches)
- [`modules/web/components/views/shared/CommandPalette.tsx`](../modules/web/components/views/shared/CommandPalette.tsx) — Cmd+K

If you add a new menu-consuming surface, use `limit=0` — don't pick a
new magic number.

### The launcher endpoint

The app launcher does **not** use `/api/v1/modules`. It hits a custom
endpoint that joins modules with their menu counts and filters out
ghost apps in one SQL pass:

```http
GET /api/modules/launcher
```

Defined in
[`modules/apps/src/routes/index.ts`](../modules/apps/src/routes/index.ts).
Returns only modules where:

- `status = 'installed'`
- `isactive = true`
- `application = true`
- `hidden = false`
- **`COUNT(menus WHERE app_id = m.id) > 0`** — the ghost-app filter.

That last clause hides:

- Sub-modules that contribute menus to a parent app via `menus_app`
  (their own `app_id` ends up with 0 menus).
- Pure-API / utility modules accidentally flagged `application: true`
  with no menu tree.

Three call sites share this endpoint: [`useAppFetch`](../modules/web/components/layout/AppShell/useAppFetch.ts),
[`AppLauncher`](../modules/web/components/layout/AppLauncher.tsx),
[`CategoryAppRail`](../modules/web/components/layout/CategoryAppRail.tsx).
Don't re-implement the filter on the client.

---

## 3. Caching "always-used" data

Reference / outline data — menus, app categories, registered models,
view definitions — is hit by multiple surfaces on every navigation.
Each surface used to issue its own fetch on mount, which meant 3–4
identical `/api/v1/menus` calls on first paint and another round on
every route change. Two patterns avoid that:

### Pattern A — module-level singleton cache (vanilla React)

For data shared across many components that mount/unmount at
unpredictable times (the navigation surfaces), use a module-scoped
cache + in-flight dedup + subscriber set. Reference implementations:

- [`modules/web/hooks/useMenus.ts`](../modules/web/hooks/useMenus.ts) — menus tree source
- [`modules/web/hooks/useAppCategories.ts`](../modules/web/hooks/useAppCategories.ts) — category metadata

The shape:

```ts
let cache: T[] | null = null
let inflight: Promise<T[]> | null = null
const subscribers = new Set<(rows: T[]) => void>()

async function fetchOnce(token: string): Promise<T[]> {
  if (cache) return cache
  if (inflight) return inflight
  inflight = (async () => { /* fetch, cache, broadcast */ })()
  return inflight
}

export function useThing() {
  const [rows, setRows] = useState<T[]>(cache || [])
  useEffect(() => {
    const sub = (r: T[]) => setRows(r)
    subscribers.add(sub)
    if (!cache) void fetchOnce(token).then(setRows)
    return () => subscribers.delete(sub)
  }, [token])
  return rows
}

export function invalidateThing() { cache = null }
```

Three guarantees: a single network round trip per page-load (even with
20 components mounting), instant re-render when admin edits invalidate,
and no stale closures across remounts.

### Pattern B — React Query (view definitions, per-model data)

For data keyed by a parameter (a view definition per model, a record
per id), use React Query — the cache key encodes the parameter and
keeps the right copy per key. Reference:
[`modules/web/hooks/useModelQuery.ts`](../modules/web/hooks/useModelQuery.ts).

`useModelViews({ model })` already does this for view definitions:

```ts
staleTime: 5 * 60_000,   // Views rarely change — 5 min before refetch
gcTime:    30 * 60_000,  // Keep in cache for 30 min across navs
```

Use the same `staleTime` / `gcTime` for any new per-key fetch (form
definitions, action lists, etc.) so navigation between two records of
the same model is instant.

### What to cache vs. what not to

| Cache | Don't cache |
| --- | --- |
| Menus, apps, app categories | Notifications |
| View / form / action definitions | Search results (debounced) |
| Registered model schemas | Audit logs, recent activity |
| Surfaces (multi-tenant routing) | Anything paginated by user input |
| Languages, currencies, countries | Live cart / chatter messages |

Rule: if the data is **derived from the manifest / admin config**, cache
it. If it's **derived from user activity**, don't.

### Invalidation hooks

| Trigger | Call |
| --- | --- |
| Admin edits an app category | `invalidateAppCategories()` |
| Install / upgrade / uninstall a module | `invalidateMenus()` + `queryClient.invalidateQueries({ queryKey: ['model'] })` |
| Edit a view definition | `queryClient.invalidateQueries({ queryKey: ['model', model, 'views'] })` |

The Apps UI calls these on the relevant admin actions; don't reach into
the cache from random components.

---

## 4. Checklist before adding a new list fetch

1. **How many rows can this realistically return?** If bounded and small
   (menus, apps, categories), use `limit=0`. Otherwise, paginate.
2. **Use the auto-CRUD endpoint** (`/api/v1/<table>`) unless you need a
   server-side join (then add a custom route under the owning module's
   `routes/index.ts`).
3. **Pass an explicit `domain`** instead of filtering client-side — it
   keeps the pool happier and respects ACL/record rules.
4. **Don't re-derive launcher / menu filters on the client.** The server
   endpoints are the single source of truth.

---

## 5. Runtime debugging

- `/api/modules/runtime-status` — in-memory state of every loaded
  module (`seeded` / `apis_generated` / `failed` + error message). Use
  this when a route is 404'ing and you suspect the owning module's
  `initFunction` threw.
- `/api/modules` — DB rows for every discovered module (status,
  version, dependencies, view count).
- `/api/modules/launcher` — what the launcher rail actually sees after
  the ghost-app filter.
