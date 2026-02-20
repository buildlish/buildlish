# Tedred ERP — Next-Generation Architecture Strategy

> How to build a modern ERP that surpasses Odoo and ERPNext in every dimension.

---

## Table of Contents

1. [Where We Stand vs Competitors](#1-where-we-stand)
2. [API Strategy — All Types, When to Use What](#2-api-strategy)
3. [Modular Monolith vs Microservices](#3-modular-monolith-vs-microservices)
4. [Heavy Business Logic — Accounting, Manufacturing, Payroll](#4-heavy-business-logic)
5. [Security Architecture — The #1 Gap](#5-security-architecture)
6. [Database Architecture — Advanced PostgreSQL](#6-database-architecture)
7. [Accounting Engine — Immutable Double-Entry Ledger](#7-accounting-engine)
8. [AI/LLM Integration — The Differentiator](#8-ai-llm-integration)
9. [Modern Frontend Patterns](#9-modern-frontend-patterns)
10. [Integration & Webhook System](#10-integration--webhook-system)
11. [Workflow Engine](#11-workflow-engine)
12. [Developer Experience](#12-developer-experience)
13. [Deployment & Scaling](#13-deployment--scaling)
14. [Implementation Roadmap](#14-implementation-roadmap)

---

## 1. Where We Stand

### Current Scorecard vs Odoo & ERPNext

| Area | Tedred | Odoo | ERPNext | Gap |
|---|---|---|---|---|
| ORM / CRUD | Raw pg, auto-DDL, JSONB translate | 30yr mature Python ORM | DocType JSON ORM | Computed fields, relations |
| Auto-API | REST auto-generated + bulk | XML-RPC (legacy), JSON-2 (new) | REST auto from DocType | **Ahead** |
| View System | JSONB in DB, enricher | 14+ types, XPath inheritance | JSON-driven forms | View inheritance, more types |
| Module System | manifest.json, xmlid, topo sort | __manifest__.py, xmlid | hooks.py, fixtures | **On par** |
| i18n | translate:true JSONB, auto-glob | .po files, translate=True | CSV files | **On par / Ahead** |
| Security / ACL | Roles defined, **not enforced** | 3-layer (groups→ACL→record rules) | DocType perms + user perms | **Critical gap** |
| Multi-tenancy | Shared schema, tenant_id | DB-per-tenant | DB-per-site | Different approach |
| Real-time | Socket.IO, JWT auth | WebSocket (gevent) | Socket.IO + Redis | On par |
| Frontend | React + ShadCN + Zustand | OWL (custom framework) | Vue.js (Frappe UI) | **Ahead** |

### What Odoo/ERPNext Will Never Have

1. **TypeScript end-to-end** — full type safety from DB schema to React component
2. **Modern React ecosystem** — ShadCN, TanStack, Zustand vs OWL/jQuery
3. **Auto-discovered i18n** — import.meta.glob vs manual .po/.csv
4. **JSON-native views** — JSONB in PostgreSQL vs XML arch strings
5. **Node.js event loop** — handles 10x concurrent connections vs Python threads

---

## 2. API Strategy

### The Four-Layer API Architecture

```
External Partners ──→ REST /api/v1/  (versioned, rate-limited, OpenAPI docs)
Frontend (React) ──→ tRPC           (type-safe, auto-inferred, zero boilerplate)
Internal Modules ──→ EventBus       (async, decoupled, saga-ready)
Future Services  ──→ gRPC           (binary, streaming, polyglot)
```

### Layer 1: REST — External / Public API

**Keep and improve.** Your `/api/data/:model` is the right foundation.

**Critical upgrades needed:**

#### a) API Versioning (do this NOW, before production customers)

```
/api/v1/data/:model          ← stable, never break
/api/v1/data/:model/:id
/api/v1/data/:model/count
/api/v1/data/:model/bulk
```

Once a customer integrates against v1, you can never change it. Introduce `/api/v1/` prefix immediately.

#### b) Cursor-Based Pagination (replaces offset)

```typescript
// Problem: OFFSET 50000 LIMIT 25 → PostgreSQL scans 50,025 rows
// Solution: Cursor pagination — constant cost regardless of page

// Request:  GET /api/v1/data/invoices?limit=25&cursor=eyJpZCI6Ii4uLiJ9
// Response: { data: [...], nextCursor: "eyJpZCI6Ii4uLiJ9", hasMore: true }

// SQL: WHERE (created_at, id) < ($cursor_ts, $cursor_id)
//      ORDER BY created_at DESC, id DESC LIMIT 25

// Cursor = base64(JSON.stringify({ id, created_at }))
```

Add to `BaseModel.findAll()` as an alternative to `offset`:

```typescript
interface CursorPaginationOptions {
  cursor?: string        // base64-encoded { id, sortField }
  limit?: number         // default 25, max 100
  direction?: 'forward' | 'backward'
}
```

#### c) OpenAPI Auto-Generation

Your `AutoApiGenerator` + `ModelSchema` field types can generate OpenAPI 3.1 automatically:

```typescript
// Use zod-to-openapi to convert your existing Zod schemas
// Serve with swagger-ui-express at /api/docs
// Odoo's API docs are notoriously poor — this is a competitive edge
```

#### d) Rate Limiting with Redis (not in-memory)

```typescript
// Differentiated limits:
// Public (unauthenticated): 100 req/15min
// Authenticated:            5,000 req/15min
// Internal (service-to-service): unlimited
// Per tenant, not per IP — stored in Redis for horizontal scaling
```

### Layer 2: tRPC — Frontend to Backend

**The biggest DX win possible.** Your frontend manually calls `fetch('http://localhost:3000/api/data/...')` everywhere. tRPC eliminates this entirely:

```typescript
// packages/core/src/trpc/router.ts
// Auto-generate a CRUD router for every model in ModelRegistry

function generateModelRouter(Model: typeof BaseModel) {
  return t.router({
    list: t.procedure
      .input(z.object({ page: z.number(), limit: z.number(), filters: z.record(z.any()) }))
      .query(({ input }) => Model.findAll(input)),

    get: t.procedure
      .input(z.object({ id: z.string().uuid() }))
      .query(({ input }) => Model.findById(input.id)),

    create: t.procedure
      .input(Model.zodSchema())  // auto-inferred from FieldDefinition
      .mutation(({ input }) => Model.create(input)),

    update: t.procedure
      .input(z.object({ id: z.string().uuid(), data: Model.zodSchema().partial() }))
      .mutation(({ input }) => Model.update(input.id, input.data)),

    delete: t.procedure
      .input(z.object({ id: z.string().uuid() }))
      .mutation(({ input }) => Model.delete(input.id)),
  })
}

// Frontend usage (fully typed, auto-completed):
const { data } = trpc.salesOrders.list.useQuery({ page: 1, limit: 25, filters: {} })
// TypeScript knows the exact shape of data — no manual typing needed
```

**Result:** End-to-end type safety from `FieldDefinition` → Zod schema → tRPC router → React hook. Zero `fetch()` calls, zero manual types, zero runtime type errors.

### Layer 3: GraphQL — Complex Queries / Nested Data

For dashboard widgets and relational queries where REST over-fetches:

```graphql
# One request replaces 6 REST calls:
query SalesOrderDetail($id: ID!) {
  salesOrder(id: $id) {
    number
    date
    customer { name email address { city country } }
    lines { product { name sku } quantity unitPrice }
    shipments { trackingNumber status }
    invoices { number amountDue status }
  }
}
```

**Implementation:** Use `mercurius` (Fastify GraphQL, faster than Apollo) with schema auto-generated from `ModelRegistry`. Add `graphql: true` to a module's manifest to enable.

### Layer 4: gRPC — Future Inter-Service Communication

Only needed if/when you extract services (reporting, file processing, AI). Use `@grpc/grpc-js` with Protocol Buffers for binary serialization (3-10x smaller than JSON).

### Comparison Matrix

| | REST | tRPC | GraphQL | gRPC |
|---|---|---|---|---|
| **Use for** | External API, webhooks | Frontend ↔ Backend | Complex nested queries | Service ↔ Service |
| **Type safety** | Manual (OpenAPI) | **Automatic** | Schema-driven | Protobuf-driven |
| **Performance** | Good | Great (no serialization overhead) | Good (query planning) | Best (binary) |
| **Caching** | HTTP caching (CDN) | React Query | Apollo cache | Manual |
| **When to add** | Already have | **Phase 1** | Phase 2 | Phase 3 (if needed) |

---

## 3. Modular Monolith vs Microservices

### The Verdict: Stay Modular Monolith

**Every major ERP is a monolith:** SAP S/4HANA, Oracle Fusion, Odoo 17, Dynamics 365. Shopify processes 30TB/minute with a modular monolith and 4,000+ engineers. The reason: ERP business logic is deeply interconnected — a sales order touches inventory, accounting, CRM, and notifications in a single transaction.

Microservices would turn this:
```typescript
// Monolith: one database transaction
await db.transaction(async (tx) => {
  const order = await SalesOrder.confirm(orderId, tx)
  await Inventory.reserve(order.lines, tx)
  await JournalEntry.create(order.accountingData, tx)
  // All succeed or all fail — ACID guaranteed
})
```

Into this:
```
SalesService → HTTP → InventoryService → HTTP → AccountingService
// What happens if AccountingService is down?
// Now you need: saga orchestrator, compensating transactions,
// distributed tracing, service mesh, retry logic, dead letter queues...
```

### What You Already Have (and it's correct)

Your `ModuleLoader` + `manifest.json` + `eventBus` is textbook modular monolith:
- Modules are independently loadable units
- Topological dependency sort
- Data files with xmlid tracking
- Event-driven cross-module communication

### Hard Boundaries Between Modules

Enforce that modules only communicate through public APIs, never internal imports:

```
modules/sales/ can import from:
  - packages/core/*           (shared infrastructure)
  - modules/base/index.ts     (public API only)

modules/sales/ CANNOT import from:
  - modules/inventory/src/*   (internal!)
  - modules/accounting/models/* (internal!)
```

Use ESLint `import/no-restricted-paths` to enforce at lint time.

Cross-module communication goes through `eventBus`:
```typescript
// modules/sales/src/services/SalesOrderService.ts
eventBus.publish('sales_order:confirmed', { orderId, lines, customerId })

// modules/inventory/src/subscribers/sales.ts
eventBus.subscribe('sales_order:confirmed', async (event) => {
  await StockReservation.reserve(event.data.lines)
})

// modules/accounting/src/subscribers/sales.ts
eventBus.subscribe('sales_order:confirmed', async (event) => {
  await JournalEntry.createFromSalesOrder(event.data.orderId)
})
```

### When to Extract a Microservice (the 3 exceptions)

| Service | Why Extract | Communication | Technology |
|---|---|---|---|
| **Report Worker** | CPU-heavy aggregations block event loop (P&L over 1M journal entries) | BullMQ jobs → PostgreSQL results | Node.js + Piscina worker threads |
| **File Processor** | PDF generation, Excel import, image resize are CPU+I/O heavy | BullMQ jobs → S3/local storage | Node.js or Go |
| **AI/ML Service** | Python ecosystem (PyTorch, scikit-learn) for forecasting, OCR, NLP | HTTP (FastAPI) or gRPC | Python |

These are **worker services**, not business logic services. The business logic stays in the monolith.

### Saga Pattern for Cross-Module Workflows

For workflows that span modules (sales order → inventory → accounting → notification), use choreography via your eventBus:

```
SalesOrder.confirm()
    → publishes 'sales_order:confirmed'
    → Inventory subscribes → reserves stock
        → publishes 'inventory:reserved'
        → Accounting subscribes → creates journal entry
            → publishes 'accounting:entry_posted'
            → Notification subscribes → sends email

If Inventory fails:
    → publishes 'inventory:reservation_failed'
    → Sales subscribes → cancels order (compensation)
```

Each step is independent, each module owns its own logic, failures are handled via compensation events. No distributed transaction coordinator needed.

For complex multi-step workflows with human tasks (purchase approval flows, expense approval chains), use **Temporal.io** TypeScript SDK — workflows survive server restarts, have built-in retry/timeout/compensation.

---

## 4. Heavy Business Logic

### Is Node.js/TypeScript Sufficient?

**Yes, for 95% of ERP operations.** Most ERP logic is I/O-bound (waiting on database queries), which Node.js handles better than Python because of the event loop.

Where Node.js struggles:
- Financial report aggregation over millions of rows
- FIFO/AVCO/LIFO inventory costing across thousands of stock moves
- Payroll computation with complex tax rules
- Currency revaluation batch processing
- BOM explosion for manufacturing

### Solution Architecture: Three-Tier Compute

```
┌─────────────────────────────────────────────────┐
│  Tier 1: Node.js Event Loop (main process)      │
│  - All CRUD, API handling, business logic       │
│  - 95% of operations                            │
│  - Single-threaded, non-blocking                │
├─────────────────────────────────────────────────┤
│  Tier 2: Worker Threads (Piscina pool)          │
│  - Report generation                            │
│  - Payroll calculation                          │
│  - Data import/export                           │
│  - Same Node.js process, separate threads       │
├─────────────────────────────────────────────────┤
│  Tier 3: External Services                      │
│  - Rust/WASM for FIFO costing (10-50x faster)  │
│  - Python for AI/ML (forecasting, OCR, NLP)     │
│  - Go sidecar for MRP explosion                 │
└─────────────────────────────────────────────────┘
```

### Tier 2: Worker Threads with Piscina

```typescript
// packages/core/src/workers/pool.ts
import Piscina from 'piscina'

export const computePool = new Piscina({
  filename: resolve(__dirname, 'compute-worker.js'),
  minThreads: 2,
  maxThreads: Math.max(4, cpus().length - 1),
  idleTimeout: 30_000,
})

// Usage in accounting module:
export class ReportService {
  static async generateProfitLoss(params: PLParams): Promise<PLReport> {
    // Offloaded to worker thread — does NOT block API requests
    return computePool.run({ type: 'profit_loss', params })
  }
}
```

### Tier 3a: Rust → WASM for Compute-Heavy Algorithms

For algorithms like FIFO inventory costing that iterate over thousands of stock moves:

```rust
// crates/inventory-costing/src/lib.rs
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn compute_fifo_cost(moves_json: &str) -> String {
    let moves: Vec<StockMove> = serde_json::from_str(moves_json).unwrap();
    let result = fifo_engine(moves);
    serde_json::to_string(&result).unwrap()
}
// Build: wasm-pack build --target nodejs
// Result: 10-50x faster than pure JS for array-heavy financial math
```

Load in Node.js:
```typescript
// packages/core/src/wasm/inventory.ts
const wasmModule = await WebAssembly.instantiate(
  await readFile('./dist/inventory_costing.wasm')
)
export const computeFifoCost = wasmModule.exports.compute_fifo_cost
```

### Tier 3b: Python Sidecar for AI/ML

```
Node.js main app → BullMQ job → Python FastAPI worker
                              → Processes with PyTorch/scikit-learn
                              → Writes results to PostgreSQL
                              → Node.js reads results (or LISTEN/NOTIFY)
```

```python
# python-services/ai/main.py
from fastapi import FastAPI
from sklearn.ensemble import IsolationForest

app = FastAPI()

@app.post("/anomaly-detection/journal-entries")
async def detect_anomalies(entries: list[dict]):
    features = [[e['amount'], e['account_code']] for e in entries]
    model = IsolationForest(contamination=0.05)
    predictions = model.fit_predict(features)
    return [e for e, p in zip(entries, predictions) if p == -1]
```

### BullMQ Job Queues (Formalized)

```typescript
// packages/core/src/queue/queues.ts
export const queues = {
  reports:   new Queue('reports',   { connection: redis }),  // P&L, trial balance
  emails:    new Queue('emails',    { connection: redis }),  // transactional email
  documents: new Queue('documents', { connection: redis }),  // PDF generation
  imports:   new Queue('imports',   { connection: redis }),  // CSV/Excel import
  webhooks:  new Queue('webhooks',  { connection: redis }),  // outbound delivery
  ai:        new Queue('ai',        { connection: redis }),  // ML inference
} as const

// Parent-child pattern for monthly close:
await queues.reports.add('monthly-close', { month: '2025-01' }, {
  children: subsidiaries.map(s => ({
    name: 'subsidiary-close',
    data: { subsidiaryId: s.id, month: '2025-01' },
    queueName: 'reports',
  }))
})
// Parent completes only when ALL children succeed
```

---

## 5. Security Architecture — The #1 Gap

### Current State: Dangerous

Your `PermissionManager` defines roles and permissions but `BaseModel.findAll()` does **not enforce them**. Any user with a valid JWT can read/write any record in any table. This is the single biggest risk.

### Target: Three-Layer Security (matching Odoo)

```
Layer 1: Model ACL       — "Can this user CREATE sales_orders at all?"
Layer 2: Record Rules     — "Can this user see THIS specific sales order?"
Layer 3: Field Security   — "Can this user see the margin field?"
```

### Layer 1: Model ACL in BaseModel

```typescript
// packages/core/src/model/BaseModel.ts — add to findAll/create/update/delete

static async findAll<T>(options?: FindAllOptions): Promise<T[]> {
  // BEFORE building SQL:
  const userId = TenantContext.getUserId()
  if (userId) {
    const canRead = await ACL.check(userId, this.getTableName(), 'read')
    if (!canRead) throw new AccessError(`No read access to ${this.getTableName()}`)
  }
  // ... existing query logic
}

static async create<T>(data: Partial<T>): Promise<T> {
  const userId = TenantContext.getUserId()
  if (userId) {
    const canCreate = await ACL.check(userId, this.getTableName(), 'create')
    if (!canCreate) throw new AccessError(`No create access to ${this.getTableName()}`)
  }
  // ... existing create logic
}
```

ACL table:
```sql
CREATE TABLE model_access (
  id UUID PRIMARY KEY,
  model VARCHAR(100) NOT NULL,        -- 'sales_orders'
  role_id UUID NOT NULL,              -- FK to roles
  perm_read BOOLEAN DEFAULT FALSE,
  perm_create BOOLEAN DEFAULT FALSE,
  perm_update BOOLEAN DEFAULT FALSE,
  perm_delete BOOLEAN DEFAULT FALSE,
  perm_export BOOLEAN DEFAULT FALSE
);
-- Permissions are ADDITIVE across roles (union, like Odoo)
```

### Layer 2: Record Rules (Row-Level Security)

Two implementation options:

**Option A: Application-level (simpler, slower)**
```typescript
// Record rules stored in DB, evaluated in findAll()
// { model: 'sales_orders', domain: { userId: '$currentUser' }, groups: ['sales_user'] }

static async findAll<T>(options?: FindAllOptions): Promise<T[]> {
  const rules = await RecordRule.getForModel(this.getTableName(), currentUserGroups)
  // Inject rule conditions into WHERE clause
  for (const rule of rules) {
    whereConditions.push(rule.toSQL(currentUserId, currentCompanyId))
  }
}
```

**Option B: PostgreSQL RLS (stronger, database-enforced)**
```sql
-- Enable RLS on all business tables
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;

-- Policy: users see only their company's data
CREATE POLICY company_isolation ON sales_orders
  USING (company_id = current_setting('app.current_company_id')::uuid);

-- Policy: sales users see only their own orders
CREATE POLICY own_orders ON sales_orders
  FOR SELECT
  USING (
    current_setting('app.user_role') = 'admin'
    OR user_id = current_setting('app.current_user_id')::uuid
  );

-- Set per request in middleware:
await db.execute(`SET LOCAL app.current_company_id = '${companyId}'`)
await db.execute(`SET LOCAL app.current_user_id = '${userId}'`)
await db.execute(`SET LOCAL app.user_role = '${userRole}'`)
```

**Recommendation:** Start with Option A (faster to implement, easier to debug), migrate critical tables to Option B (PostgreSQL RLS) for defense-in-depth.

### Layer 3: Field-Level Security

```typescript
// In FieldDefinition, add:
interface FieldDefinition {
  // ... existing fields
  groups?: string[]  // only users in these groups can see this field
}

// In transformRow(), strip fields the user can't see:
for (const [fieldName, def] of Object.entries(schema)) {
  if (def.groups && !userGroups.some(g => def.groups.includes(g))) {
    delete result[fieldName]
  }
}
```

### Field-Level Encryption for PII

```typescript
// Fields with encrypted: true in FieldDefinition
// Store as AES-256-GCM encrypted, decrypt on read for authorized users

// Encrypt: tax_id, bank_account, ssn, salary
// Key stored in env (ENCRYPTION_KEY) or AWS KMS / HashiCorp Vault
// Your packages/core/src/crypto already has AES-256-GCM — wire it into BaseModel
```

### Tamper-Proof Audit Log (Hash Chain)

```typescript
// Upgrade your existing AuditLog to be tamper-evident:
interface AuditEntry {
  id: string
  timestamp: Date
  userId: string
  action: string
  tableName: string
  recordId: string
  oldValues: Record<string, unknown>
  newValues: Record<string, unknown>
  previousHash: string  // SHA-256 of previous entry
  hash: string          // SHA-256(id + timestamp + ... + previousHash)
}
// Any tampering breaks the chain — detectable by verification walk
// Required for SOC2, ISO 27001, financial audits
```

---

## 6. Database Architecture — Advanced PostgreSQL

### Extensions to Enable

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";     -- already using
CREATE EXTENSION IF NOT EXISTS "pgcrypto";       -- field encryption
CREATE EXTENSION IF NOT EXISTS "ltree";          -- chart of accounts hierarchy
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- fuzzy text search
CREATE EXTENSION IF NOT EXISTS "btree_gist";     -- exclusion constraints (fiscal periods)
-- Optional:
CREATE EXTENSION IF NOT EXISTS "timescaledb";    -- time-series analytics
CREATE EXTENSION IF NOT EXISTS "pg_cron";        -- scheduled jobs in DB
```

### Full-Text Search (Progressive Strategy)

**Stage 1 (now): PostgreSQL tsvector** — zero infrastructure:
```sql
-- Add computed search column to searchable models
ALTER TABLE companies ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(email, '')), 'B')
  ) STORED;
CREATE INDEX idx_companies_fts ON companies USING gin(search_vector);

-- Query:
SELECT * FROM companies
WHERE search_vector @@ plainto_tsquery('english', 'Acme Corp')
ORDER BY ts_rank(search_vector, plainto_tsquery('english', 'Acme Corp')) DESC;
```

Add `searchable?: boolean` to `FieldDefinition` → auto-create tsvector columns in `createAllTables()`.

**Stage 2 (100K+ records): Meilisearch** — instant search, typo tolerance, Arabic/RTL support:
```typescript
// Sync via eventBus:
eventBus.subscribe('companies:created', async (event) => {
  await meili.index('companies').addDocuments([event.data])
})
```

**Stage 3 (millions): Elasticsearch/OpenSearch** — complex relevance, faceted search.

### Table Partitioning for High-Volume Tables

```typescript
// Add to ModelOptions:
interface ModelOptions {
  partitionBy?: {
    column: string           // 'created_at'
    strategy: 'range' | 'list' | 'hash'
    interval?: string        // 'month' for range
  }
}

// Auto-creates: PARTITION BY RANGE (created_at)
// pg_cron creates monthly partitions automatically
// Critical for: journal_entry_lines, audit_logs, stock_moves, mail_messages
```

### Materialized Views for Dashboards

```sql
-- Sales summary — refreshed every 15 minutes
CREATE MATERIALIZED VIEW mv_sales_summary AS
SELECT
  date_trunc('day', order_date) as day,
  COUNT(*) as order_count,
  SUM(amount_total) as revenue,
  AVG(amount_total) as avg_order_value,
  tenant_id
FROM sales_orders WHERE state = 'done'
GROUP BY 1, tenant_id;

CREATE UNIQUE INDEX ON mv_sales_summary (day, tenant_id);

-- Auto-refresh via pg_cron:
SELECT cron.schedule('refresh-sales-summary', '*/15 * * * *',
  'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_sales_summary');
```

### LISTEN/NOTIFY for Real-Time (Replaces Polling)

```typescript
// Bridge PostgreSQL events to your WebSocket:
const listenClient = await pool.connect()
await listenClient.query('LISTEN record_changes')

listenClient.on('notification', (msg) => {
  const event = JSON.parse(msg.payload!)
  // Forward to WebSocket clients watching this record
  websocketService.emitToUsers(event.watchers, 'record:updated', event)
})

// Trigger on table: pg_notify('record_changes', row_to_json(NEW))
```

### Connection Pooling

```
Node.js instances (3+ replicas)
    ↓ port 6432
PgBouncer (transaction pooling mode)
    ↓ port 5432
PostgreSQL primary ──→ Read replica(s) for reporting
```

PgBouncer in **transaction pooling** mode allows 1000 concurrent app connections to share 100 actual PostgreSQL connections. Essential for production.

---

## 7. Accounting Engine — Immutable Double-Entry Ledger

### The Three-Table Core

```sql
-- 1. Chart of Accounts (hierarchical via ltree)
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) UNIQUE NOT NULL,     -- '1100', '2000', '4100'
  name VARCHAR(200) NOT NULL,
  type VARCHAR(20) NOT NULL,            -- asset, liability, equity, revenue, expense
  path LTREE,                           -- '1.11.1100' for hierarchy queries
  is_reconcilable BOOLEAN DEFAULT FALSE,
  currency_id UUID REFERENCES currencies(id),
  company_id UUID NOT NULL,
  tenant_id UUID NOT NULL
);
CREATE INDEX accounts_path_gist ON accounts USING GIST (path);

-- 2. Journal Entries (IMMUTABLE once posted)
CREATE TABLE journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference VARCHAR(50) UNIQUE NOT NULL,  -- 'JE/2025/00001'
  date DATE NOT NULL,
  memo TEXT,
  state VARCHAR(20) NOT NULL DEFAULT 'draft', -- draft, posted (NEVER deleted)
  reversal_of UUID REFERENCES journal_entries(id), -- for corrections
  source_model VARCHAR(50),     -- 'sales_orders' — what generated this
  source_id UUID,               -- FK to source record
  company_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  -- IMMUTABILITY CONSTRAINT:
  CONSTRAINT no_future_dates CHECK (date <= CURRENT_DATE + INTERVAL '1 day')
);

-- 3. Journal Lines (the actual debits and credits)
CREATE TABLE journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES journal_entries(id),
  account_id UUID NOT NULL REFERENCES accounts(id),
  debit NUMERIC(18,2) DEFAULT 0 CHECK (debit >= 0),
  credit NUMERIC(18,2) DEFAULT 0 CHECK (credit >= 0),
  amount_currency NUMERIC(18,2),  -- in transaction currency
  currency_id UUID REFERENCES currencies(id),
  partner_id UUID,                -- for reconciliation
  CONSTRAINT debit_xor_credit CHECK (NOT (debit > 0 AND credit > 0))
);

-- Balance invariant: every posted entry MUST balance
CREATE OR REPLACE FUNCTION check_entry_balance() RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT ABS(SUM(debit) - SUM(credit))
      FROM journal_lines WHERE entry_id = NEW.entry_id) > 0.005 THEN
    RAISE EXCEPTION 'Journal entry does not balance';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_balance
  AFTER INSERT OR UPDATE ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION check_entry_balance();
```

### Immutability Rules

```typescript
// In JournalEntry model:
static async update(id: string, data: any): Promise<any> {
  const entry = await this.findById(id)
  if (entry.state === 'posted') {
    throw new Error('Cannot modify a posted journal entry. Create a reversal instead.')
  }
  return super.update(id, data)
}

static async delete(id: string): Promise<void> {
  throw new Error('Journal entries cannot be deleted. Cancel or reverse them.')
}

// Correction = reversal entry + new entry
static async reverse(id: string, reason: string): Promise<JournalEntry> {
  const original = await this.findById(id)
  // Create reversal with flipped debits/credits
  const reversal = await this.create({
    date: new Date(),
    memo: `Reversal of ${original.reference}: ${reason}`,
    reversal_of: id,
    lines: original.lines.map(l => ({ ...l, debit: l.credit, credit: l.debit }))
  })
  return reversal
}
```

### Multi-Currency with Exchange Rate History

```sql
CREATE TABLE exchange_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency_id UUID NOT NULL REFERENCES currencies(id),
  to_currency_id UUID NOT NULL REFERENCES currencies(id),
  rate NUMERIC(18,6) NOT NULL,
  date DATE NOT NULL,
  source VARCHAR(50),  -- 'manual', 'ecb', 'openexchangerates'
  UNIQUE(from_currency_id, to_currency_id, date)
);

-- Get rate for a date (falls back to most recent):
CREATE FUNCTION get_rate(from_curr UUID, to_curr UUID, for_date DATE)
RETURNS NUMERIC AS $$
  SELECT rate FROM exchange_rates
  WHERE from_currency_id = from_curr AND to_currency_id = to_curr
    AND date <= for_date
  ORDER BY date DESC LIMIT 1;
$$ LANGUAGE SQL STABLE;
```

**Rules:** All amounts stored as `NUMERIC(18,2)`. NEVER use `FLOAT` or `MONEY` type.

### Tax Engine (Pluggable)

```typescript
interface TaxRule {
  id: string
  name: string           // 'Standard VAT 20%'
  type: 'percentage' | 'fixed'
  rate: number           // 20.00 for 20%
  scope: 'sale' | 'purchase' | 'both'
  country: string        // ISO 3166-1 alpha-2
  isInclusive: boolean   // price includes tax or not
  accountId: string      // account to post tax to
}

// For simple jurisdictions: internal engine
// For complex (US sales tax, EU VAT OSS): integrate TaxJar or Fonoa API
```

### Fiscal Period Closing

```sql
CREATE TABLE fiscal_periods (
  id UUID PRIMARY KEY,
  name VARCHAR(50) NOT NULL,      -- 'January 2025'
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  state VARCHAR(20) DEFAULT 'open', -- open, locked, closed
  company_id UUID NOT NULL,
  -- Prevent overlapping periods:
  CONSTRAINT no_overlap EXCLUDE USING gist (
    company_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  )
);

-- Trigger: prevent posting to closed periods
CREATE FUNCTION prevent_closed_period() RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM fiscal_periods
    WHERE start_date <= NEW.date AND end_date >= NEW.date
      AND state IN ('locked', 'closed') AND company_id = NEW.company_id
  ) THEN
    RAISE EXCEPTION 'Cannot post to a closed fiscal period';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## 8. AI/LLM Integration — The Differentiator

### Why This Matters

SAP invested $1B+ in Joule. Microsoft has Copilot in Dynamics 365. Odoo has... nothing. ERPNext has... nothing. This is your biggest competitive opportunity.

### Architecture: AI as a Module with Tool Definitions

```typescript
// modules/ai/manifest.json
{
  "name": "AI Assistant",
  "code": "ai",
  "system": false,
  "dependencies": ["base"],
  "app": {
    "name": "AI",
    "icon": "Sparkles",
    "description": "AI-powered insights, automation, and natural language queries"
  }
}
```

### Feature 1: Natural Language → SQL/API

```typescript
// User types: "Show me all overdue invoices for customers in UAE"
// System:
//   1. Extracts schema context from ModelRegistry
//   2. Sends to LLM with few-shot examples
//   3. Validates generated SQL is read-only
//   4. Injects tenant_id filter
//   5. Executes and returns results

export class NLQueryService {
  static async query(text: string, tenantId: string) {
    const schemaContext = buildSchemaFromRegistry(ModelRegistry.getAllModels())

    const response = await llm.chat({
      system: `You generate PostgreSQL SELECT queries for an ERP database.
               Schema: ${schemaContext}
               Always add WHERE tenant_id = '${tenantId}'.
               Return JSON: { "sql": "SELECT ...", "explanation": "..." }`,
      user: text,
    })

    const { sql } = JSON.parse(response)
    if (!/^SELECT/i.test(sql.trim())) throw new Error('Only SELECT queries allowed')

    return db.query(sql)
  }
}
```

### Feature 2: AI Document Processing (Invoice OCR)

```
User uploads invoice PDF/image
    → AI extracts: vendor, date, amount, line items, tax
    → Creates draft bill in accounting module
    → User reviews and confirms
```

Libraries: **Mindee** (Node.js SDK), **Veryfi** (110+ fields), or **Claude Vision** for custom extraction.

### Feature 3: Smart Defaults & Auto-Fill

```typescript
// When user selects a customer on a sales order:
// AI suggests: payment terms, shipping address, default salesperson
// Based on: previous orders, customer profile, company policy

eventBus.subscribe('form:field_changed', async ({ model, field, value, formData }) => {
  if (model === 'sales_orders' && field === 'customerId') {
    const suggestions = await AIService.suggestDefaults('sales_orders', {
      customerId: value,
      userId: TenantContext.getUserId(),
    })
    // Returns: { paymentTerms: '30_days', salesperson: 'user_123' }
    websocketService.emitToUser(userId, 'form:suggestions', suggestions)
  }
})
```

### Feature 4: Anomaly Detection

```python
# Python sidecar: flag unusual journal entries
# Large amounts, unusual account combinations, weekend posting
# Uses Isolation Forest — simple, effective, no training data needed
```

### Feature 5: Inline AI (not a sidebar)

```
Press / in any text field → AI autocomplete
@ to reference ERP records
Right-click a number → "Explain this figure" → shows source journal entries
"Draft this PO based on last month's pattern"
```

This is what **Holded** (Spanish ERP) does and it's significantly ahead of Odoo.

---

## 9. Modern Frontend Patterns

### Virtual Scrolling for Large Lists

Replace paginated ListViews with infinite scroll using **TanStack Virtual**:

```typescript
import { useVirtualizer } from '@tanstack/react-virtual'

const virtualizer = useVirtualizer({
  count: records.length,   // can be 100,000+
  getScrollElement: () => parentRef.current,
  estimateSize: () => 48,  // row height
  overscan: 10,
})
// Only renders ~30 DOM nodes regardless of total count
```

**Result:** Odoo caps at 80 rows per page. ERPNext caps at 100. You render 100,000+ smoothly.

### Optimistic UI Updates

```typescript
// Using TanStack Query — saves feel instant
const mutation = useMutation({
  mutationFn: (data) => api.post(`/api/data/sales_orders`, data),
  onMutate: async (newOrder) => {
    await queryClient.cancelQueries({ queryKey: ['sales_orders'] })
    const previous = queryClient.getQueryData(['sales_orders'])
    queryClient.setQueryData(['sales_orders'], (old) => [...old, { ...newOrder, _optimistic: true }])
    return { previous }
  },
  onError: (err, _vars, ctx) => {
    queryClient.setQueryData(['sales_orders'], ctx.previous)
    toast.error('Failed to save')
  },
})
```

### Real-Time Collaboration with CRDTs

```typescript
// Layer Yjs on your existing WebSocket:
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'

const ydoc = new Y.Doc()
const provider = new WebsocketProvider(wsUrl, `record-${recordId}`, ydoc)
// Multiple users edit same form simultaneously — no conflicts
// No ERP (Odoo, SAP, ERPNext) has this
```

### Drag-and-Drop Form Builder

Use **dnd-kit** to let users customize form layouts. Output to your existing `LayoutDefinition` schema (header/tabs/footer + GroupDefinition). Closes the loop: drag-and-drop produces JSON that your FormView renders.

### Offline-First / PWA

```typescript
// vite.config.ts — add PWA plugin
import { VitePWA } from 'vite-plugin-pwa'
plugins: [VitePWA({ strategies: 'injectManifest' })]

// IndexedDB for local cache, sync on reconnect
// Critical for: field sales reps (quotes offline), warehouse staff (receiving without WiFi)
```

---

## 10. Integration & Webhook System

### Outbound Webhooks (Production-Grade)

```typescript
// Webhook delivery with HMAC signatures + exponential retry:
export class WebhookService {
  static async deliver(event: DomainEvent, endpoint: WebhookEndpoint) {
    const payload = JSON.stringify(event)
    const signature = createHmac('sha256', endpoint.secret)
      .update(payload).digest('hex')

    await queues.webhooks.add('deliver', {
      url: endpoint.url,
      payload,
      signature: `sha256=${signature}`,
    }, {
      attempts: 7,
      backoff: { type: 'exponential', delay: 5000 },
      // Retry: 5s, 10s, 20s, 40s, 80s, 160s, 320s
      // After 7 failures → dead letter queue
    })
  }
}

// Registration API:
// POST /api/v1/webhooks
// { url: "https://example.com/hook", events: ["sales_order:confirmed", "invoice:paid"] }
```

### Open Banking Integration

Real-time bank feeds that auto-reconcile — the feature that made Xero and Pennylane win:

| Region | Provider | Use Case |
|---|---|---|
| US/Canada | Plaid | Bank feeds, account verification |
| Europe/UK | TrueLayer | PSD2 bank feeds, 300+ banks |
| EU | Enable Banking | 2,500+ ASPSPs |
| Global | Yapily | Multi-region, Node.js SDK |

### Automation Engine (Zapier-style, built-in)

```typescript
// Trigger-Condition-Action stored in DB:
interface Automation {
  trigger: {
    event: 'record.created' | 'record.updated' | 'field.changed'
    model: string
    field?: string
  }
  conditions: Array<{
    field: string
    operator: 'eq' | 'gt' | 'lt' | 'contains'
    value: unknown
  }>
  actions: Array<{
    type: 'send_email' | 'create_record' | 'webhook' | 'update_field'
    params: Record<string, unknown>
  }>
}
// Evaluated via eventBus on every model event
```

---

## 11. Workflow Engine

### Lightweight State Machine (for approvals, status flows)

```typescript
interface WorkflowDefinition {
  name: string
  states: string[]
  transitions: Array<{
    from: string | string[]
    to: string
    action: string
    conditions?: Array<(ctx: any) => boolean>
    onEnter?: (ctx: any) => Promise<void>
  }>
}

// Example: Purchase Order Approval
const poApproval: WorkflowDefinition = {
  name: 'purchase_order_approval',
  states: ['draft', 'submitted', 'approved', 'rejected'],
  transitions: [
    {
      from: 'draft', to: 'submitted', action: 'submit',
      onEnter: async (ctx) => {
        await NotificationService.notifyApprovers(ctx.order)
      }
    },
    {
      from: 'submitted', to: 'approved', action: 'approve',
      conditions: [
        (ctx) => ctx.user.hasRole('manager'),
        (ctx) => ctx.order.amount <= ctx.user.approvalLimit,
      ]
    },
    {
      from: 'submitted', to: 'rejected', action: 'reject',
      onEnter: async (ctx) => {
        await NotificationService.notifyRejection(ctx.order, ctx.reason)
      }
    },
  ]
}
```

For complex visual workflows (non-technical users), use `bpmn-engine` (npm) which parses BPMN 2.0 XML and executes in Node.js — compatible with bpmn.io for visual design.

---

## 12. Developer Experience

### CLI for Module Scaffolding

```bash
npx tedred generate module hr-payroll
# → modules/hr-payroll/
#   ├── index.ts
#   ├── manifest.json
#   ├── models/index.ts
#   ├── views/index.ts
#   ├── i18n/en_US.ts
#   └── i18n/ar_SA.ts

npx tedred generate model Payslip --module hr-payroll \
  --fields "employee:relation,period:date,gross:decimal,net:decimal,status:enum"
# → generates model, views, and registers in index.ts
```

### Factory-Based Test Data

```typescript
const factory = {
  company: (overrides = {}) => Company.create({
    name: faker.company.name(), currency: 'USD', ...overrides
  }),
  salesOrder: async (overrides = {}) => {
    const company = await factory.company()
    const customer = await factory.partner({ companyId: company.id })
    return SalesOrder.create({
      companyId: company.id, partnerId: customer.id, date: new Date(), ...overrides
    })
  }
}

// Test:
it('posts a sales order and creates journal entries', async () => {
  const order = await factory.salesOrder({ amount: 1000 })
  await SalesOrderService.confirm(order.id)
  const entries = await JournalEntry.findAll({ where: { sourceId: order.id } })
  expect(entries).toHaveLength(2)
})
```

### Config Version Control (Git-style)

```typescript
// Every view/menu/workflow change creates a snapshot:
@Model({ tableName: 'config_versions' })
export class ConfigVersion extends BaseModel {
  static schema = {
    entityType: { type: 'string' },   // 'view', 'menu', 'workflow'
    entityId: { type: 'uuid' },
    version: { type: 'integer' },
    snapshot: { type: 'jsonb' },       // full config at this point
    changedBy: { type: 'uuid' },
    diff: { type: 'jsonb' },           // RFC 6902 JSON Patch
  }
}
// Rollback = restore snapshot. Diff display = apply JSON patch.
// No ERP has this. Odoo consultant changes a workflow → no undo.
```

---

## 13. Deployment & Scaling

### Docker Compose (Development)

```yaml
services:
  api:
    build: ./apps/main
    depends_on: [postgres, redis]
    environment:
      DATABASE_URL: postgres://tedred:pass@pgbouncer:6432/tedred

  web:
    build: ./modules/web
    command: npm run dev
    ports: ["5174:5174"]

  worker:
    build: ./apps/main
    command: node dist/worker.js
    depends_on: [postgres, redis]

  postgres:
    image: timescale/timescaledb:latest-pg16
    volumes: [pgdata:/var/lib/postgresql/data]

  redis:
    image: redis:7-alpine

  pgbouncer:
    image: bitnami/pgbouncer
    environment:
      PGBOUNCER_POOL_MODE: transaction
      PGBOUNCER_MAX_CLIENT_CONN: 1000
      PGBOUNCER_DEFAULT_POOL_SIZE: 25

  meilisearch:
    image: getmeili/meilisearch:v1.7
```

### Kubernetes (Production)

```
                    ┌─ API Pod (x3, autoscale)
                    │
Ingress → Service ──┼─ Worker Pod (x1-10, autoscale by queue depth)
                    │
                    └─ WebSocket Pod (x2, sticky sessions)

PostgreSQL (managed: RDS/CloudSQL)
Redis (managed: ElastiCache/Memorystore)
Meilisearch (dedicated VM or managed)
```

### Observability

**OpenTelemetry** for distributed tracing across your modular monolith:
```typescript
import { NodeSDK } from '@opentelemetry/sdk-node'
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
// Auto-instruments: Express, pg, ioredis, HTTP, DNS
// Export to Jaeger (self-hosted) or Grafana Tempo
```

---

## 14. Implementation Roadmap

### Phase 1: Foundation (Weeks 1-6) — Close Critical Gaps

| # | Task | Impact | Effort |
|---|---|---|---|
| 1 | **Security: Model ACL enforcement in BaseModel** | Critical | Medium |
| 2 | **Security: Record rules (application-level)** | Critical | Medium |
| 3 | **API versioning: /api/v1/ prefix** | High (prevents future pain) | Low |
| 4 | **Cursor pagination in BaseModel.findAll()** | High (scalability) | Low |
| 5 | **Immutable accounting journal (3-table core)** | High (accounting foundation) | Medium |
| 6 | **Unify dual model registry** | Medium (code health) | Low |

### Phase 2: Modern API + Performance (Weeks 7-12)

| # | Task | Impact | Effort |
|---|---|---|---|
| 7 | **tRPC layer auto-generated from ModelRegistry** | High (DX) | Medium |
| 8 | **TanStack Virtual in ListView** | High (UX) | Low |
| 9 | **TanStack Query + optimistic updates** | High (UX) | Medium |
| 10 | **BullMQ formalized queues (reports, emails, webhooks)** | High | Low |
| 11 | **PostgreSQL tsvector search columns** | Medium | Low |
| 12 | **OpenAPI auto-generation from ModelSchema** | Medium (enterprise sales) | Medium |

### Phase 3: Competitive Differentiators (Weeks 13-24)

| # | Task | Impact | Effort |
|---|---|---|---|
| 13 | **Webhook outbound system with HMAC + retry** | High (integrations) | Medium |
| 14 | **Materialized views for dashboards** | High (performance) | Low |
| 15 | **Worker thread pool (Piscina) for reports** | Medium | Low |
| 16 | **Chart of accounts with ltree** | High (accounting) | Medium |
| 17 | **Multi-currency exchange rate engine** | High (international) | Medium |
| 18 | **Tax engine (pluggable rules)** | High (accounting) | Medium |
| 19 | **Workflow state machine** | High (business process) | Medium |
| 20 | **Field-level encryption for PII** | Medium (compliance) | Medium |

### Phase 4: Next-Generation (Weeks 25-40)

| # | Task | Impact | Effort |
|---|---|---|---|
| 21 | **NL2SQL query layer (AI module)** | Very High (differentiator) | Medium |
| 22 | **AI invoice OCR** | Very High (AP automation) | Medium |
| 23 | **GraphQL auto-generated from models** | High | Medium |
| 24 | **Real-time collaboration (Yjs + WebSocket)** | Very High (unique) | High |
| 25 | **Open Banking integration** | Very High (accountant killer feature) | High |
| 26 | **Automation engine (trigger-condition-action)** | High | Medium |
| 27 | **CLI scaffolding** | Medium (contributor DX) | Medium |
| 28 | **Plugin sandbox (isolated-vm)** | High (marketplace) | High |
| 29 | **Config version control** | Medium (enterprise) | Medium |
| 30 | **Offline-first PWA** | High (field users) | High |

---

## Key Libraries Reference

| Category | Library | Package |
|---|---|---|
| Type-safe API | tRPC | `@trpc/server` + `@trpc/client` |
| Data fetching | TanStack Query | `@tanstack/react-query` |
| Virtual scrolling | TanStack Virtual | `@tanstack/react-virtual` |
| Worker threads | Piscina | `piscina` |
| Job queue | BullMQ | `bullmq` |
| Search | Meilisearch | `meilisearch` |
| Drag & drop | dnd-kit | `@dnd-kit/core` |
| Collaboration | Yjs | `yjs` + `y-websocket` |
| Validation | Zod | `zod` (already used) |
| OpenAPI | zod-to-openapi | `@asteasolutions/zod-to-openapi` |
| Observability | OpenTelemetry | `@opentelemetry/sdk-node` |
| WASM | wasm-pack | Rust toolchain |
| AI/OCR | Mindee | `mindee` |
| Tax (US) | TaxJar | `taxjar` |
| Tax (Global) | Fonoa | REST API |
| Banking (EU) | TrueLayer | REST API |
| Banking (US) | Plaid | `plaid` |
| OAuth2/OIDC | openid-client | `openid-client` |
| Test data | Faker | `@faker-js/faker` |

---

## The Bottom Line

Tedred ERP's core is already stronger than ERPNext's Frappe framework in several areas (auto-API, i18n, JSONB views, TypeScript type safety). The path to surpassing Odoo requires:

1. **Security enforcement** — the only blocking issue for production
2. **Immutable accounting** — the foundation all financial modules build on
3. **AI integration** — the gap neither Odoo nor ERPNext will close soon
4. **Real-time collaboration** — no ERP has this, and your WebSocket infrastructure is ready
5. **Modern frontend** — React + TanStack + ShadCN is already years ahead of OWL/jQuery

The architecture is sound. The module system is right. Execute on security and accounting first, then the differentiators.
