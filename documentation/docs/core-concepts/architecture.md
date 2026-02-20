---
sidebar_position: 1
---

# Architecture Overview

Tedred ERP is a modular, multi-tenant enterprise resource planning system built with TypeScript.

## Tech Stack

| Layer | Technology |
| ----- | ---------- |
| Backend | Express + TypeScript |
| Frontend | React + Vite + ShadCN UI + Tailwind CSS + Zustand |
| Database | PostgreSQL |
| Package Manager | pnpm (monorepo) |

## Monorepo Structure

```
tedred-erp/
├── packages/
│   └── core/                  # Shared framework (models, API, security, services)
├── modules/
│   ├── base/                  # System module — users, companies, settings
│   ├── apps/                  # App launcher & module management
│   ├── web/                   # Frontend SPA (React + Vite)
│   ├── sales/                 # Sales orders & quotations
│   ├── crm/                   # Leads, opportunities, pipelines
│   ├── hr/                    # Employees, departments
│   ├── inventory/             # Stock & warehouses
│   ├── accounting/            # Chart of accounts, journals
│   ├── purchase/              # Purchase orders
│   ├── project/               # Projects & tasks
│   ├── helpdesk/              # Tickets & SLA
│   ├── mail/                  # Internal messaging
│   ├── notification/          # Notifications
│   ├── documents/             # Document management
│   ├── expenses/              # Expense reports
│   ├── manufacturing/         # BOM & work orders
│   └── website/               # Website builder
├── apps/
│   ├── main/                  # Express server entry point
│   └── website/               # Next.js website renderer
└── addons/                    # Third-party / community modules
```

## Module Lifecycle

When the server starts, the `ModuleLoader` orchestrates all module loading in this order:

```
1. Discover    → Scan modules/ and addons/ for manifest.json files
2. Resolve     → Sort by dependencies and loadOrder (first → normal → last)
3. Initialize  → Register models, create/migrate database tables
4. Generate    → Mount REST API routes via ApiRouter
5. Seed        → Populate apps, menus, views, and reference data
```

### Load Phases

| Phase | Modules | Purpose |
| ----- | ------- | ------- |
| `first` | base, apps | Core tables must exist before others |
| `normal` | sales, crm, hr, etc. | Business modules |
| `last` | web | Frontend SPA serves after all APIs are ready |

## Module File Structure

Every module follows this convention:

```
modules/mymodule/
├── manifest.json              # Module metadata, menus, app definition
├── index.ts                   # Module class (initialize, generateApis, seed)
├── models/
│   ├── MyModel.model.ts       # Model definition
│   └── index.ts               # Model registration barrel
├── views/
│   ├── mymodel.views.ts       # View definitions (list, form, kanban, etc.)
│   └── index.ts               # Views barrel export
├── i18n/
│   ├── en_US.ts               # English translations
│   └── ar_SA.ts               # Arabic translations
├── data/
│   └── seed.ts                # Reference data to seed on startup
├── components/                # Optional: custom frontend widgets
│   └── widgets/
│       └── my_widget.tsx
└── manifest.json
```

## manifest.json

The manifest is the entry point for module discovery. It tells the system everything about your module.

```json
{
  "name": "Sales",
  "code": "sales",
  "version": "1.0.0",
  "description": "Sales orders, quotations, and revenue management",
  "author": "Your Name",
  "category": "Sales",
  "system": false,
  "moduleClass": "SalesModule",
  "entryPoint": "./index.ts",
  "dependencies": [],
  "app": {
    "icon": "shopping-cart",
    "color": "#8b5cf6",
    "sequence": 15,
    "category": "Sales",
    "description": "Manage quotations, sales orders, and sales teams"
  },
  "data": ["data/reports.ts"],
  "menus": [
    {
      "name": "Orders",
      "code": "sales_orders_group",
      "icon": "file-text",
      "sequence": 10,
      "children": [
        {
          "name": "Quotations",
          "code": "sales_quotations",
          "model": "SalesQuotation",
          "view_id": "salesquotation.list",
          "view_type": "list",
          "icon": "file-edit",
          "sequence": 1
        },
        {
          "name": "Sales Orders",
          "code": "sales_orders",
          "model": "SalesOrder",
          "view_id": "salesorder.list",
          "view_type": "list",
          "icon": "clipboard-list",
          "sequence": 2
        }
      ]
    }
  ]
}
```

### Manifest Fields

| Field | Type | Description |
| ----- | ---- | ----------- |
| `name` | string | Display name of the module |
| `code` | string | Unique identifier (lowercase, no spaces) |
| `version` | string | Semantic version |
| `description` | string | Short description |
| `author` | string | Author name |
| `category` | string | Grouping category for the app launcher |
| `system` | boolean | `true` for core modules (base, web); `false` for business modules |
| `loadOrder` | string | `"first"`, `"normal"` (default), or `"last"` |
| `moduleClass` | string | Exported class name from `index.ts` |
| `entryPoint` | string | Path to module entry file (usually `"./index.ts"`) |
| `dependencies` | string[] | Array of module codes this module depends on |
| `app` | object | Creates an App record in the app launcher |
| `menus` | array | Hierarchical menu structure |
| `data` | string[] | Data files to load during seeding |

### Menu Definition

Menus are hierarchical. Each menu item can have:

| Field | Type | Description |
| ----- | ---- | ----------- |
| `name` | string | Display label |
| `code` | string | Unique code |
| `model` | string | PascalCase model name (e.g., `"SalesOrder"`) |
| `view_id` | string | View identifier (e.g., `"salesorder.list"`) |
| `view_type` | string | `"list"`, `"form"`, `"kanban"`, `"calendar"` |
| `icon` | string | Lucide icon name |
| `sequence` | number | Sort order |
| `children` | array | Nested sub-menus |
| `groups` | string[] | Restrict visibility to user groups |
| `metadata` | object | Extra config (e.g., `{ "defaultOpen": true }`) |

## Module Class

Every module exports a class with three static methods:

```typescript
import { logger, Express } from '@tedred/core'

export class SalesModule {
  private static initialized = false
  private static apisGenerated = false

  // Step 1: Register models and create database tables
  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Sales module...')

    const { registerSalesModels } = await import('./models/index.js')
    await registerSalesModels()

    const { BaseModel } = await import('@tedred/core')
    await BaseModel.createAllTables()

    this.initialized = true
  }

  // Step 2: Mount REST API routes
  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    const { ApiRouter } = await import('@tedred/core')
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

  // Step 3: Seed reference data (apps, menus, views are auto-seeded from manifest)
  static async seed(): Promise<void> {
    logger.info('Seeding Sales module data...')
    // Custom seeding logic here (optional)
  }
}
```

## Key Concepts

| Concept | Description |
| ------- | ----------- |
| **Model** | TypeScript class extending `BaseModel` — defines a database table, its schema, and business logic |
| **View** | JSON definition that describes how a model's data is displayed in the UI (list, form, kanban, calendar) |
| **Widget** | React component that renders a specific field type or custom UI in a form/list view |
| **Workflow** | State machine defined on a model — controls allowed status transitions |
| **Server Action** | Named business method exposed via API — triggered from UI buttons |
| **Onchange** | Reactive handler that computes field values when a watched field changes |
| **Sequence** | Auto-incrementing number generator for document numbering (e.g., SO-2026-000001) |
| **Record Rule** | Row-level security filter — controls which records a user can see/edit |
