<h1 align="center">Buildlish</h1>

<p align="center">
  <strong>Open-source modular business platform. Define models — get database, REST API, React UI, and MCP server for free.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-blue.svg"></a>
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6.svg">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16+-336791.svg">
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> &bull;
  <a href="#features">Features</a> &bull;
  <a href="#screenshots">Screenshots</a> &bull;
  <a href="#creating-a-module">Module Guide</a> &bull;
  <a href="#field-types">Field Types</a> &bull;
  <a href="#view-system">View System</a> &bull;
  <a href="#api-reference">API Reference</a> &bull;
  <a href="#contributing">Contributing</a>
</p>

---

## Screenshots

### Workspace — bento launcher
Everything an admin does starts here. Categories are auto-derived from installed modules; each tile drills into that category's apps.

![Workspace](docs/screenshots/home.png)

### Contacts app — full ERP shell
Icon rail on the left, per-app menu sidebar, breadcrumbed workbench, list view with sort / group-by / filter / advanced search / pagination. Every model gets this shell for free.

![Contacts app](docs/screenshots/contacts-app.png)

### AI Module Builder — describe an app in English
Ships in every install. Uses the LLM of your choice (Claude Sonnet 4 by default) plus the MCP tools your platform exposes to scaffold models, views, menus, and workflows end-to-end.

![AI Module Builder](docs/screenshots/ai-builder.png)

### Settings — the depth of the platform
Just one of the built-in system apps. Jobs, Queue, Webhooks, Subscriptions, Notifications, Master Data, Workflows, Templates, Executions, Approvals, Audit Trail — all first-class, all auto-CRUD'd.

![Settings app](docs/screenshots/settings.png)

### Command palette + Ask Yahya
`⌘K` opens both the palette and the AI assistant. The assistant reads through the same MCP tools your integrations expose, so it can actually query, mutate, and orchestrate.

![Command palette + AI assistant](docs/screenshots/command-palette.png)

### System & Tools — one of the auto-generated category groups
Workflow, Webhook, AI Builder, Audit & Compliance, UI Customization, Federation, Personas, Settings — each one an installable app, each one a peer of the rest.

![System & Tools](docs/screenshots/system-tools.png)

### Sign-in
Themed login page — brand tokens are theme-kit driven, so re-skinning is a token swap.

![Sign-in](docs/screenshots/login.png)

---

## What's New

Recent additions across the framework and the built-in ERP modules:

### Form UX — chatter + sidebar
- **FormSidebar** — Links, Share, Metadata footer, ★ **Favourite**, ♥ **Follow** reaction buttons wired to real endpoints (`record_favourites`, `mail_followers`, `record_shares`), not local state.
- **ChatterWidget** — inline **New Email** compose dialog; Activity timeline sourced from `audit_trails` instead of a hardcoded empty list.
- **ActionToolbar** — **prev/next record** chevrons on the form header; hidden until the caller threads sibling ids.
- **Share flow** — email → user lookup → grant with `view / comment / edit` permission + optional expiry.

### Module lifecycle
- **AutoFixer** (`packages/core/src/module/validation/AutoFixer.ts`) — deterministic corrections for common view issues: many2one `relation` inference from naming convention, `reference:` → `relation:` rename, edit-distance-1 table typo repair. Opt in with `BUILDLISH_VALIDATE_AUTOFIX=1`.
- **ModuleLoader** — `installModule` / `upgradeModule` / `uninstallModule` now normalise `@name` → `name` codes automatically; sync-then-seed ordering fixed so freshly-installed modules no longer land with `app_id=NULL` menus.
- **`warmModelsFromDisk`** — validation preloads a module's `models/*.model.ts` so views/menus for non-installed modules validate without false "Model X not found" errors.

### New models (in `modules/mail/`)
- **RecordFavourite** — polymorphic `(user, model, record_id)` bookmark backing the ★ button.
- **RecordShare** — polymorphic per-record grant `(model, record_id, shared_with_user_id, permission, expires_at)`.

### App launcher / navigation
- Bento **category tiles** and drill views now include dotted-code submodules (`hrms.*`, `operations.*`, `finance.*`) — first-class apps that were being silently filtered out.

### Reliability fixes
- Menu backfill helper — recursive-CTE SQL that reconstructs `app_id` for orphan menus by tracing each subtree to its owning module.
- Auto-CRUD `/api/data/{table}` now works out of the box for the new reaction tables; hot-registered on ESM decorator side-effects.

---

## What is Buildlish?

Buildlish is a TypeScript-first, modular framework for building ERP, CRM, POS, and any business application. Think **Next.js for business apps** — you define the data model and the framework handles everything else.

### Write a model:

```typescript
@Model({ tableName: 'products', timestamps: true, softDelete: true, audit: true })
export class Product extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    price: { type: 'decimal', precision: 10, scale: 2 },
    categoryId: { type: 'uuid', reference: { table: 'categories', field: 'id', onDelete: 'SET NULL' } },
    status: { type: 'enum', enumName: 'product_status_enum', enum: ['draft', 'active', 'archived'], default: 'draft' },
    description: { type: 'text' },
  }
}
```

### Get automatically:

| What you get | Details |
| --- | --- |
| **Database table** | Auto-created with indexes, constraints, enums |
| **REST API** | `GET`, `POST`, `PUT`, `DELETE` + search, pagination, sorting, filtering, domain expressions |
| **React UI** | List, form, kanban, calendar — all view types from one definition |
| **MCP Server** | AI-accessible resources and tools for every model (Claude, GPT, etc.) |
| **Audit trail** | Every create/update/delete logged with before/after snapshots |
| **FK expansion** | Related records resolved automatically (shows name, not UUID) |
| **TypeScript types** | Full type safety across the stack |
| **WebSocket events** | Real-time updates on record changes |

---

## Features

### Core Framework

- **Model-driven architecture** — Define schema once, get database + API + UI + AI tools
- **Auto API generation** — RESTful endpoints with search, filtering, pagination, cursor pagination, domain expressions, field selection, batch operations, JSON-RPC
- **Auto MCP Server** — Every model becomes an AI-accessible resource with tools for CRUD, search, and actions — works with Claude, GPT, and any MCP-compatible client
- **Modular system** — Self-contained modules with models, views, menus, i18n, data, actions, workflows
- **Module loader** — Auto-discovery, dependency resolution, topological sorting, hot reload

### Database

- **Custom ORM** — Built on PostgreSQL with raw SQL performance
- **Auto DDL** — Tables, columns, indexes, enums, constraints created automatically from schema
- **Multi-tenant** — Row-level isolation (`tenant_id`) or database-per-tenant with connection pooling
- **Soft delete** — Logical deletion with paranoid queries
- **Audit log** — Change tracking with before/after snapshots
- **Domain expressions** — Full boolean logic for filtering: `AND`, `OR`, `NOT`, `ilike`, `in`, `between`, joins across relations
- **Supabase support** — Use Supabase as your PostgreSQL provider with SSL

### Security

- **JWT authentication** — Login, refresh, logout with configurable expiry
- **Role-based access (RBAC)** — Roles, groups, permissions with inheritance
- **Record rules** — Domain-based row-level security (e.g., "users can only see their own records")
- **Field security** — Per-field read/write restrictions by group
- **OAuth2 provider** — Built-in OAuth2 server with authorization code flow
- **Encryption** — AES encryption for sensitive fields, bcrypt for passwords

### View System (14 view types)

- **List** — Data table with sorting, filtering, search, export, bulk actions
- **Form** — Record editor with tabs, groups, smart buttons, workflow status bar
- **Kanban** — Pipeline view with drag-and-drop, grouped by any field
- **Calendar** — Date-based event display with day/week/month views
- **Dashboard** — KPI metrics, charts, and data widgets
- **Pivot** — Pivot table for multi-dimensional analysis
- **Graph** — Bar, line, pie, doughnut charts
- **Gallery** — Card-based visual grid
- **Gantt** — Timeline and project scheduling
- **Tree** — Hierarchical data display
- **Activity** — Timeline of activities and logs
- **Map** — Geospatial visualization
- **Report** — Print-ready PDF/Excel reports
- **Search** — Advanced search interface with saved filters

### Field Widgets (36+ types)

`StringField` `NumberField` `BooleanField` `DateField` `TimeField` `SelectionField` `EmailField` `PhoneField` `UrlField` `PasswordField` `MoneyField` `RatingField` `TextField` `HtmlField` `JsonField` `FileField` `ImageCropperField` `SignatureField` `BarcodeField` `Many2OneField` `Many2ManyField` `One2ManyField` `ColorField` `TagField` `DurationField` `DynamicLinkField` `AddressField` `SlugField` `UuidField` `TranslationEditor` and more

### Workflow Engine

- **Declarative state machines** — Define states, transitions, and guards in the model
- **Transition hooks** — Run logic on state changes (validation, side effects, notifications)
- **Status bar** — Visual workflow state in form views

### Internationalization

- **Per-module i18n** — Each module has its own translation files
- **RTL support** — Full right-to-left layout for Arabic, Hebrew, etc.
- **Dynamic locale** — Switch language per request via `X-Locale` header

### Reporting

- **Template system** — Define report templates with Tiptap editor
- **PDF generation** — Server-side PDF rendering
- **Excel export** — Spreadsheet generation from any list view
- **Scheduled reports** — Cron-based report delivery via email

### Real-time

- **WebSocket** — Live record updates, notifications, chat
- **Server-Sent Events (SSE)** — Streaming responses for long operations
- **Event bus** — Publish/subscribe across modules

### AI & Automation

- **MCP Server** — Auto-generated Model Context Protocol server exposes every model as an AI resource
- **AI Builder** — Build modules with AI assistance (code generation, scaffolding)
- **No-code Maker** — Visual schema designer, view builder, automation editor
- **Agent framework** — Multi-agent runtime with specialized agents
- **Context providers** — Cross-module context for AI understanding

### CLI Tooling

```bash
buildlish dev                        # Start development server
buildlish generate module <name>     # Scaffold a new module
buildlish generate model <mod> <name> # Add a model to a module
buildlish generate view <model> <type> # Generate a view definition
buildlish db migrate                 # Sync database schema
buildlish db seed                    # Run data seeders
buildlish db reset                   # Drop and recreate (destructive)
buildlish shell                      # Interactive REPL with DB access
buildlish user create                # Create user interactively
buildlish service list               # List microservices
buildlish docker up/down             # Manage Docker services
buildlish info                       # System, DB, Redis, module status
```

---

## Quick Start

### Prerequisites

- Node.js >= 20
- pnpm >= 8
- PostgreSQL (or [Supabase](https://supabase.com) free tier)

### Installation

```bash
git clone https://github.com/buildlish/buildlish.git
cd buildlish
pnpm install
cp .env.example .env
```

Edit `.env` with your database credentials:

```bash
# PostgreSQL
DATABASE_URL=postgresql://postgres:password@localhost:5432/buildlish

# Or Supabase
DATABASE_PROVIDER=supabase
DATABASE_URL=postgresql://postgres:password@db.xxx.supabase.co:5432/postgres
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=your-anon-key
```

Start the development server:

```bash
pnpm dev
```

Open `http://localhost:5174` — you'll be prompted to create an admin user on first load.

### Using the CLI

```bash
# Generate a complete module with interactive prompts
pnpm buildlish generate module inventory

# Start dev server with all modules
pnpm buildlish dev --all
```

---

## Project Structure

```text
buildlish/
  packages/
    core/                 # Framework core (auto CRUD, ORM, module loader, MCP, workflow)
      src/
        api/              #   REST API engine, handlers, middleware
        auth/             #   JWT, OAuth2, session management
        cache/            #   Redis caching layer
        context/          #   Request context (tenant, locale, user)
        database/         #   ORM, multi-tenant, audit, soft delete
        domain/           #   Domain expression engine (filtering)
        mcp/              #   MCP server auto-generation
        model/            #   BaseModel, decorators, schema builder, DDL
        module/           #   Module loader, discovery, validation, AutoFixer
        openapi/          #   OpenAPI 3.0 spec generation
        reporting/        #   PDF, Excel, template engine
        security/         #   RBAC, record rules, field security
        storage/          #   File storage (local, S3)
        view/             #   View enrichment and validation
        workflow/         #   State machine engine
    cli/                  # `buildlish` command (dev / db / user / module / mcp)
    core-server/          # HTTP server runtime
    core-openapi/         # Standalone OpenAPI helpers
    core-tenant-router/   # Multi-tenant request routing

  modules/                # ~70 first-class modules. A few callouts:

    # Foundation / infrastructure
    base/                 #   Users, companies, roles, permissions, settings
    web/                  #   React UI — 14 view types, 36+ field widgets, ShellKit
    apps/                 #   Module management + launcher
    audit/                #   Audit trail + compliance
    encryption/           #   Envelope encryption (KEK/DEK, AES-256-GCM)
    presence/             #   Real-time presence + soft field locks
    coediting/            #   OT / Yjs co-editing transport
    quotas/               #   Tenant quotas + rate limiting
    federation/           #   Cross-instance module federation
    search/               #   Hybrid tsvector + pgvector search
    openapi/              #   Per-module OpenAPI spec exposure

    # Comms / collaboration
    mail/                 #   Chatter, followers, RecordFavourite, RecordShare
    notification/         #   In-app notifications
    notify/               #   Multi-channel (email / SMS / push)
    discuss/              #   Channels + threads
    sms/                  #   SMS providers + delivery tracking
    webhook/              #   Outbound webhook subscriptions + audit

    # Runtime
    queue/                #   Async job processing (idempotency, dependencies, backoff)
    jobs/                 #   Scheduled job runner
    cron/                 #   Cron expression scheduling
    workflow/             #   Declarative state machines + parallel executor

    # AI
    ai/                   #   Skills, agents, policies, runs — pluggable LLMs
    builder/              #   AI Module Builder (describe an app in English)
    maker/                #   Visual no-code app builder
    composio/             #   Composio integration bridge
    browser/              #   Browser-agent sessions + action logs

    # Business apps (out of the box)
    contacts/             #   Universal contact / partner directory
    products/             #   Product catalog + pricelists
    projects/             #   Project + task management
    crm/                  #   Pipelines, leads, opportunities
    marketing/            #   Campaigns + attribution
    documents/            #   Doc requests, sharing, extraction
    esign/                #   E-signature workflows
    knowledge/            #   Wiki / KB
    bookings/             #   Appointments + resources
    loyalty/              #   Programs, tiers, redemptions
    membership/           #   Recurring memberships
    fsm/                  #   Field service management
    maintenance/          #   Equipment + preventive maintenance
    events/               #   Event management + ticketing
    survey/               #   NPS + questionnaires
    forum/                #   Community forum
    helpdesk/             #   Support tickets
    livechat/             #   Live chat with bots + routing
    rental/               #   Rental orders + fleet
    pos/                  #   Point of sale
    commerce/             #   Carts, promotions, gift cards, returns
    monitor/              #   Uptime + SEO + logs
    reporting/            #   Cross-model dashboards
    automations/          #   No-code trigger/action rules
    onboarding/           #   User tours + first-run setup
    portal/               #   Customer portal
    gdpr/                 #   DSAR, consent, breach log

    # Umbrella modules with flat submodules underneath
    finance/              #   → 25 submodules: accounting core + 20 accounting-*
                          #     (assets, banking, budgets, cashflow, close,
                          #     consolidation, e-invoicing, expense, FX, inbox,
                          #     lease, multi-book, payments-gateway, provisions,
                          #     recurring, revenue, tax-returns …)
    hrms/                 #   → 24 submodules: employees, attendance, leaves,
                          #     payroll, benefits, compensation, recruitment,
                          #     onboarding, lifecycle, talent_review, learning,
                          #     performance, engagement, checkins, timesheets,
                          #     expenses, loans, assets, documents, cases,
                          #     analytics, contractors, retention, totalrewards
    operations/           #   → 10 submodules: sales, purchase, inventory,
                          #     manufacturing, quality, shipping, fleet, utm,
                          #     products, sales_commission

  sdks/
    python/               # Python SDK for Buildlish API
    go/                   # Go SDK for Buildlish API

  services/               # Standalone microservices (opt-in)
  scripts/                # Repo-wide maintenance scripts
  docs/                   # Documentation + screenshots
    screenshots/          #   README gallery images

  # NOT in the OSS repo (gitignored):
  # - modules/website/    # Marketing site (proprietary)
  # - platfrom/           # Hosted-platform components (proprietary)
```

---

## Creating a Module

Every module is a self-contained directory:

```text
modules/inventory/
  manifest.json           # Module metadata, dependencies, models
  package.json            # npm package config
  index.ts                # Module class (initialize, generateApis, seed)
  models/
    index.ts              # Model registration
    Product.model.ts      # Model with schema definition
  views/
    index.ts              # View exports
    product.views.ts      # Declarative view definitions
  menus/
    index.ts              # Navigation menu tree
  i18n/
    en_US.ts              # English translations
    ar_SA.ts              # Arabic translations
  data/
    seed.ts               # Default data records
  actions/
    index.ts              # Server actions
```

### manifest.json

```json
{
  "name": "Inventory",
  "code": "inventory",
  "version": "1.0.0",
  "description": "Inventory and warehouse management",
  "author": "Your Name",
  "category": "Operations",
  "system": false,
  "moduleClass": "InventoryModule",
  "entryPoint": "./index.ts",
  "dependencies": ["base"],
  "models": ["inventory_products", "inventory_warehouses", "inventory_stock_moves"],
  "app": {
    "icon": "package",
    "color": "#10b981",
    "sequence": 25,
    "category": "Operations",
    "description": "Track products, warehouses, and stock movements"
  },
  "data": ["data/seed.ts"]
}
```

### Module Class (index.ts)

```typescript
import { logger, Express } from '@buildlish/core'

export * from './models'

export class InventoryModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing inventory module...')

    const { registerInventoryModels } = await import('./models/index.js')
    await registerInventoryModels()

    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    this.initialized = true
    logger.info('Inventory module initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('Seeding inventory data...')
    // Data files from manifest are seeded automatically by ModuleLoader
  }
}
```

### Model Definition

```typescript
import { BaseModel, Model } from '@buildlish/core'
import type { WorkflowDefinition } from '@buildlish/core'

@Model({
  tableName: 'inventory_products',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
})
export class InventoryProduct extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },
    sku: { type: 'string', length: 50, unique: true },
    barcode: { type: 'string', length: 100 },

    // Classification
    categoryId: {
      type: 'uuid',
      reference: { table: 'inventory_categories', field: 'id', onDelete: 'SET NULL' },
    },

    // Pricing
    costPrice: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    salePrice: { type: 'decimal', precision: 15, scale: 2, default: 0 },

    // Inventory
    stockOnHand: { type: 'decimal', precision: 12, scale: 3, default: 0 },
    reorderLevel: { type: 'decimal', precision: 12, scale: 3, default: 10 },

    // Status
    status: {
      type: 'enum',
      enumName: 'inventory_product_status_enum',
      enum: ['draft', 'active', 'discontinued'],
      default: 'draft',
    },

    // Media
    image: { type: 'string', length: 500 },
    description: { type: 'text' },

    // Timestamps (auto-managed when timestamps: true)
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  // Workflow (optional)
  static workflow: WorkflowDefinition = {
    field: 'status',
    states: {
      draft: { label: 'Draft', sequence: 1, color: '#6b7280' },
      active: { label: 'Active', sequence: 2, color: '#10b981' },
      discontinued: { label: 'Discontinued', sequence: 3, color: '#ef4444' },
    },
    transitions: [
      { from: 'draft', to: 'active', label: 'Activate' },
      { from: 'active', to: 'discontinued', label: 'Discontinue' },
      { from: 'discontinued', to: 'draft', label: 'Reactivate' },
    ],
  }

  // Server actions
  static actions = {
    mark_active: {
      label: 'Activate',
      method: 'actionMarkActive',
      confirm: 'Activate selected products?',
      multi: true,
    },
  }

  static async actionMarkActive(ids: string[]) {
    let count = 0
    for (const id of ids) {
      await InventoryProduct.update(id, { status: 'active' })
      count++
    }
    return { effect: 'notification', message: `${count} product(s) activated`, type: 'success' }
  }

  static indexes = [
    { columns: ['sku'] },
    { columns: ['barcode'] },
    { columns: ['categoryId'] },
    { columns: ['status'] },
  ]

  static relations = {
    category: { type: 'belongsTo', model: 'InventoryCategory', foreignKey: 'categoryId' },
  }
}
```

### Model Registration (models/index.ts)

```typescript
import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { InventoryProduct } from './Product.model'
export { InventoryCategory } from './Category.model'

import { InventoryProduct } from './Product.model'
import { InventoryCategory } from './Category.model'

export const registerInventoryModels = async (): Promise<void> => {
  const models = [InventoryProduct, InventoryCategory]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
```

### View Definitions (views/product.views.ts)

```typescript
export const productViews = [
  // List view
  {
    id: 'inventoryproduct.list',
    name: 'inventory.view.products',
    model: 'InventoryProduct',
    type: 'list',
    module: 'inventory',
    is_default: true,
    definition: {
      id: 'inventoryproduct.list',
      name: 'inventory.view.products',
      type: 'list',
      model: 'InventoryProduct',
      fields: {
        name: { type: 'string', string: 'inventory.field.name' },
        sku: { type: 'string', string: 'inventory.field.sku' },
        categoryId: { type: 'many2one', string: 'inventory.field.category', relation: 'inventory_categories' },
        salePrice: { type: 'decimal', string: 'inventory.field.price' },
        stockOnHand: { type: 'decimal', string: 'inventory.field.stock' },
        status: { type: 'enum', string: 'inventory.field.status', widget: 'badge' },
      },
      search: true,
      create: true,
      edit: true,
      delete: true,
      export: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '=', 'active']], default: true },
        { id: 'low_stock', name: 'Low Stock', domain: [['stockOnHand', '<=', 10]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'],
      limit: 20,
    },
  },

  // Form view
  {
    id: 'inventoryproduct.form',
    name: 'inventory.view.product',
    model: 'InventoryProduct',
    type: 'form',
    module: 'inventory',
    is_default: true,
    definition: {
      id: 'inventoryproduct.form',
      name: 'inventory.view.product',
      type: 'form',
      model: 'InventoryProduct',
      edit: true,
      header: {
        actions: ['mark_active'],
      },
      fields: {
        name: { type: 'string', string: 'inventory.field.name', required: true },
        sku: { type: 'string', string: 'inventory.field.sku' },
        barcode: { type: 'string', string: 'inventory.field.barcode' },
        categoryId: { type: 'many2one', string: 'inventory.field.category', relation: 'inventory_categories' },
        status: { type: 'enum', string: 'inventory.field.status' },
        costPrice: { type: 'decimal', string: 'inventory.field.cost_price' },
        salePrice: { type: 'decimal', string: 'inventory.field.sale_price' },
        stockOnHand: { type: 'decimal', string: 'inventory.field.stock', readonly: true },
        reorderLevel: { type: 'decimal', string: 'inventory.field.reorder_level' },
        image: { type: 'string', string: 'inventory.field.image', widget: 'image' },
        description: { type: 'text', string: 'inventory.field.description' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'sku', 'barcode', 'categoryId', 'status'] },
        ],
        tabs: [
          {
            name: 'inventory.tab.pricing',
            groups: [
              { string: 'Pricing', columns: 2, fields: ['costPrice', 'salePrice'] },
              { string: 'Stock', columns: 2, fields: ['stockOnHand', 'reorderLevel'] },
            ],
          },
          {
            name: 'inventory.tab.details',
            groups: [
              { columns: 1, fields: ['image', 'description'] },
            ],
          },
        ],
      },
    },
  },
]
```

### Menu Definition (menus/index.ts)

```typescript
import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'inventory.menu.products',
    code: 'inventory_products',
    model: 'InventoryProduct',
    view_id: 'inventoryproduct.list',
    view_type: 'list',
    icon: 'box',
    sequence: 1,
  },
  {
    name: 'inventory.menu.categories',
    code: 'inventory_categories',
    model: 'InventoryCategory',
    view_id: 'inventorycategory.list',
    view_type: 'list',
    icon: 'layers',
    sequence: 2,
  },
]
```

### Data Seeding (data/seed.ts)

```typescript
export default {
  model: 'inventory_categories',
  noupdate: false,
  records: [
    { xmlid: 'cat_electronics', name: 'Electronics', code: 'ELEC', sequence: 1 },
    { xmlid: 'cat_furniture', name: 'Furniture', code: 'FURN', sequence: 2 },
    { xmlid: 'cat_supplies', name: 'Office Supplies', code: 'SUPP', sequence: 3 },
  ],
}
```

---

## Field Types

### Text

| Type | Description | Options |
| --- | --- | --- |
| `string` | Short text | `length`, `unique` |
| `text` | Long text | - |
| `email` | Email with validation | `length` |
| `phone` | Phone number | `length` |
| `url` | URL with validation | `length` |
| `password` | Hashed password | - |
| `slug` | URL-safe slug | `length` |
| `color` | Hex color code | - |

### Numeric

| Type | Description | Options |
| --- | --- | --- |
| `integer` | Whole number | `default` |
| `decimal` | Precise decimal | `precision`, `scale` |
| `money` | Currency amount | `precision`, `scale` |
| `float` | Floating point | - |
| `bigint` | Large integer | - |

### Date/Time

| Type | Description | Options |
| --- | --- | --- |
| `date` | Date only | - |
| `time` | Time only | - |
| `datetime` | Date and time | - |
| `timestamptz` | Timestamp with timezone | `default` |

### Other

| Type | Description | Options |
| --- | --- | --- |
| `uuid` | UUID identifier | `primary`, `default` |
| `boolean` | True/false | `default` |
| `enum` | Enumerated values | `enum`, `enumName`, `default` |
| `json` / `jsonb` | JSON data | `default` |
| `array` | Array of values | - |
| `bytea` | Binary data | - |

### Field Options

```typescript
{
  type: 'string',
  required: true,           // NOT NULL
  unique: true,             // UNIQUE constraint
  length: 200,              // VARCHAR length
  default: 'value',         // Default value
  primary: true,            // Primary key
  reference: {              // Foreign key
    table: 'other_table',
    field: 'id',
    onDelete: 'CASCADE' | 'SET NULL' | 'RESTRICT',
  },
  compute: 'methodName',   // Virtual computed field
  virtual: true,            // Not stored in DB
  translate: true,          // Translatable field
  widget: 'badge',          // UI widget hint
  domain: [],               // Filter for relational fields
  readGroups: ['admin'],    // Field-level read access
  writeGroups: ['admin'],   // Field-level write access
}
```

---

## View System

### View Types

| Type | Description | Key Props |
| --- | --- | --- |
| `list` | Sortable data table | `fields`, `filters`, `orderBy`, `limit` |
| `form` | Record editor | `fields`, `layout`, `header.actions`, `header.smartButtons` |
| `kanban` | Pipeline board | `groupBy`, `titleField`, `cardFields`, `aggregateField` |
| `calendar` | Date view | `dateStart`, `dateEnd`, `titleField` |
| `dashboard` | KPI widgets | `widgets` (metric, chart, list) |
| `pivot` | Pivot analysis | `measures`, `rowGroupBy`, `colGroupBy` |
| `graph` | Charts | `chartType`, `groupBy`, `measure` |
| `gallery` | Card grid | `titleField`, `fields` |
| `gantt` | Timeline | `dateStart`, `dateEnd`, `titleField` |
| `tree` | Hierarchy | `parentField`, `childrenField` |
| `activity` | Timeline | `dateField`, `userField` |
| `report` | Print template | `template`, `orientation`, `paperSize` |

### Form Layout

```typescript
layout: {
  header: [
    { columns: 2, fields: ['name', 'status', 'categoryId'] },
  ],
  tabs: [
    {
      name: 'Details',
      groups: [
        { string: 'Pricing', columns: 2, fields: ['costPrice', 'salePrice'] },
        { string: 'Description', columns: 1, fields: ['description'] },
      ],
    },
  ],
  footer: [
    { fields: ['chatter'] },  // Activity feed widget
  ],
}
```

### Smart Buttons

```typescript
header: {
  smartButtons: [
    {
      label: 'Orders',
      icon: 'shopping-cart',
      model: 'sales_orders',          // Table name
      domain: [['productId', '=', '{id}']],
    },
  ],
  actions: ['mark_active', 'archive'],  // Server action methods
}
```

### Dashboard Widgets

```typescript
definition: {
  type: 'dashboard',
  widgets: [
    { type: 'metric', title: 'Total Products', model: 'InventoryProduct', fn: 'count' },
    { type: 'metric', title: 'Low Stock', model: 'InventoryProduct', fn: 'count', domain: [['stockOnHand', '<=', 10]] },
    { type: 'chart', title: 'By Category', model: 'InventoryProduct', chartType: 'pie', groupBy: 'categoryId', measure: { fn: 'count' } },
    { type: 'list', title: 'Recent Products', model: 'InventoryProduct', fields: ['name', 'status'], limit: 5, orderBy: ['-createdAt'] },
  ],
}
```

---

## API Reference

Every model exposes **eight** distinct API surfaces — pick whichever matches the caller. All of them are generated from the same schema, so a change in one place propagates everywhere.

| # | Surface | Path / protocol | Use case |
|---|---------|----------------|----------|
| 1 | **REST v1 (auto CRUD)** | `GET/POST/PUT/DELETE /api/v1/{table}` | HTTP clients, curl, mobile apps |
| 2 | **Data API (Odoo-style)** | `GET/POST/PUT/DELETE /api/data/{table}?domain=...` | Domain-filtered reads, the built-in React UI |
| 3 | **JSON-RPC** | `POST /api/jsonrpc` (11 methods) | Batch calls, legacy Odoo clients |
| 4 | **WebSocket events** | `ws://host/ws` | Real-time list/form/chatter updates |
| 5 | **MCP server** | stdio + HTTP | AI agents (Claude, GPT, Cursor) — every model becomes a tool |
| 6 | **OpenAPI 3.0 spec** | `GET /api/openapi.json` | Client codegen (TypeScript, Python, Go, Swift, …) |
| 7 | **GraphQL (opt-in)** | `POST /graphql` | Nested queries, mobile screens |
| 8 | **Chatter / Reactions / Files** | dedicated endpoints below | Comments, followers, attachments, audit trails |

### 1. REST v1 — auto-generated CRUD

For every model:

```text
GET    /api/v1/{table_name}              # List with pagination
GET    /api/v1/{table_name}/:id          # Get single record (FK-expanded)
POST   /api/v1/{table_name}              # Create record
PUT    /api/v1/{table_name}/:id          # Update record
DELETE /api/v1/{table_name}/:id          # Delete record (soft when audit enabled)
POST   /api/v1/{table_name}/search       # Advanced search + boolean filter groups
POST   /api/v1/{table_name}/action/:name # Execute a declared server action
GET    /api/v1/{table_name}/aggregate    # count / sum / avg / min / max group-by
POST   /api/v1/{table_name}/batch        # Bulk create / update / delete
POST   /api/v1/{table_name}/import       # CSV / JSON import with dry-run
GET    /api/v1/{table_name}/export       # CSV / JSON / Excel export
```

### 2. Data API — domain-filtered reads

Odoo-style domain expressions over the same models. Powers the built-in list/form UIs.

```text
GET  /api/data/{table}?domain=[["status","=","active"],["price",">",100]]
GET  /api/data/{table}/:id
POST /api/data/{table}
PUT  /api/data/{table}/:id
DELETE /api/data/{table}/:id
```

### 3. JSON-RPC — batch + legacy

```text
POST /api/jsonrpc
{
  "jsonrpc": "2.0",
  "method": "call",
  "params": { "model": "products", "method": "search_read",
              "args": [[["status","=","active"]], ["id","name","price"]] },
  "id": 1
}
```

### 4. WebSocket — real-time updates

```text
ws://host/ws
→ subscribe:  { "op": "sub", "channel": "products" }
← event:      { "channel": "products", "type": "create|update|delete", "record": {...} }
```

Chatter subscribes to per-record channels for live comments + reactions; list views refresh rows on `create|update|delete`.

### 5. MCP server — AI-accessible

Every model becomes an MCP **resource** (readable) and generates MCP **tools** (create/read/update/delete/search/action). A live boot exposes **~250 tools + 47 resources + prompts** across all installed modules. Works with Claude Desktop, Claude Code, Cursor, and any MCP-compatible client. Ships stdio, HTTP, and SSE transports.

```text
Endpoint:  http(s)://host/mcp        # SSE + HTTP for remote clients
CLI:       pnpm buildlish mcp        # stdio for Claude Desktop config

Tools per model:
  {table}.list      {table}.get       {table}.create    {table}.update
  {table}.delete    {table}.search    {table}.action.{name}

Plus an AI Composer at POST /api/ai/compose (12 tools exposed to the LLM
by default — cross-model orchestration).
```

### 6. OpenAPI 3.0 — client codegen

```text
GET /api/openapi.json        # Full spec of every module's endpoints
GET /api/openapi/{module}    # Per-module spec
```

Point `openapi-generator`, `swagger-codegen`, or `orval` at it to generate typed clients in any language.

### 7. GraphQL (opt-in module)

Install `modules/graphql` and every model is auto-registered as a GraphQL type with queries + mutations. Domain filters and FK expansion carry over.

### 8. Chatter / Reactions / Files / Audit

```text
GET  /api/chatter/{model}/:recordId              # Unified timeline (messages + audit)
POST /api/data/mail_messages                      # Post note or email
POST /api/data/mail_followers                     # Follow (♥)
POST /api/data/record_favourites                  # Favourite (★)
POST /api/data/record_shares                      # Share record with a user
GET  /api/data/audit_trails?domain=[...]          # Filter the audit log

POST /api/v1/attachments/upload                   # multipart upload → signed URL
GET  /api/v1/attachments/:id/url                  # fresh signed download URL
```

### Auth

```text
POST /api/auth/login      { username, password, rememberMe? } → { token, refreshToken, user }
POST /api/auth/refresh    { refreshToken } → { token }
POST /api/auth/logout
GET  /api/auth/me         # current user profile
GET  /api/auth/setup      # first-boot admin bootstrap
```

OAuth2 authorization-code flow is available via the `oauth` module for third-party integrations.

### Health + Ops

```text
GET  /api/health          # liveness
GET  /api/ready           # readiness (DB + migrations)
GET  /metrics             # Prometheus scrape (with monitor module)
```

### Query Parameters

```text
GET /api/v1/products?page=1&limit=20&sort=-createdAt&fields=name,price&status=active
GET /api/v1/products?domain=[["price",">",100],["status","=","active"]]
GET /api/v1/products?search=laptop
```

### Search API

```bash
POST /api/v1/products/search
Content-Type: application/json

{
  "search": "laptop",
  "filters": {
    "operator": "AND",
    "conditions": [
      { "field": "price", "operator": ">", "value": 100 }
    ],
    "groups": []
  },
  "domain": [["status", "=", "active"]],
  "page": 1,
  "limit": 20,
  "sort": "-price",
  "crossModel": true
}
```

### Response Format

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "MacBook Pro",
      "price": 2499.99,
      "categoryId": { "id": "cat-uuid", "name": "Electronics" },
      "status": "active"
    }
  ],
  "meta": {
    "total": 150,
    "page": 1,
    "limit": 20,
    "pages": 8
  }
}
```

---

## Auto MCP Server

Every model is automatically exposed as an **MCP (Model Context Protocol)** resource, making your entire application accessible to AI assistants like Claude.

The MCP server auto-generates:
- **Resources** for each model (schema, records, relationships)
- **Tools** for CRUD operations, search, and server actions
- **Context** about your data model for AI understanding

This means any AI client that supports MCP can read your business data, create records, run actions, and understand your schema — without writing any integration code.

---

## Database Support

| Provider | Status | Notes |
| --- | --- | --- |
| PostgreSQL | Stable | Recommended for production |
| Supabase | Stable | PostgreSQL with cloud hosting, auth, and storage |
| SQLite | Planned | For zero-config local development |
| MySQL | Planned | Community contribution welcome |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 20+ / TypeScript 5.3+ |
| Backend | Express.js, custom ORM, PostgreSQL |
| Frontend | React 19, Vite 6, Tailwind CSS 4, shadcn/ui |
| State | TanStack Query, Zustand |
| Real-time | WebSocket (socket.io), Server-Sent Events |
| Monorepo | pnpm workspaces + Turborepo |
| AI | MCP Server, multi-agent runtime |

---

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret for JWT signing (use `openssl rand -hex 32`) |
| `SESSION_SECRET` | Yes | Session encryption key |
| `PORT` | No | Server port (default: 3000) |
| `DATABASE_PROVIDER` | No | `postgresql` or `supabase` (default: postgresql) |
| `REDIS_URL` | No | Redis connection (optional, app works without it) |
| `TENANT_STRATEGY` | No | `row` or `database` (default: row) |
| `STORAGE_PROVIDER` | No | `local` or `s3` (default: local) |

---

## Included Modules

| Module | Description |
| --- | --- |
| **base** | Users, companies, roles, permissions, settings, languages, currencies |
| **web** | React view renderer, 36+ field widgets, app shell, theme system |
| **apps** | Module management, discovery, install/uninstall |
| **mail** | Internal messaging, channels, followers, chatter |
| **notification** | In-app notification system |
| **notify** | Multi-channel notifications (email, SMS, push) with templates |
| **cron** | Scheduled job runner with cron expressions |
| **queue** | Async job processing with retries and dead-letter queue |
| **audit** | Audit trail with compliance policies and automated checks |
| **builder** | AI-powered module builder with code generation |
| **maker** | Visual no-code app builder (schema designer, view editor) |
| **website** | Public website builder with pages, themes, navigation |

---

## SDKs

### Python

```python
from buildlish import Client

client = Client("http://localhost:3000", token="your-jwt-token")
products = client.search("products", domain=[["status", "=", "active"]])
```

### Go

```go
client := buildlish.NewClient("http://localhost:3000", "your-jwt-token")
products, err := client.Search("products", buildlish.Domain{{"status", "=", "active"}})
```

---

## Internal development

This is a closed codebase. Authorized employees and contractors should consult internal onboarding documentation for development setup. External contributions are not accepted.

---

## License

Proprietary — see [LICENSE](LICENSE). © Buildlish Technologies. All rights reserved.
