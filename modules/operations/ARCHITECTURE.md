# Buildlish Operations — Architecture

This document explains how the new ERP stack is organised, what's
different from Odoo / ERPNext / SAP Business One, and how to extend it.

## 1. Modules and sub-modules

The core's `ModuleLoader` now recurses into a module's own `./modules/`
directory when its manifest declares `submodules: true`. Child modules
are first-class — their own models, views, menus, i18n, APIs — but their
code is automatically namespaced to `{parent}.{child}` so collisions
across umbrellas are impossible.

```
modules/
  operations/                          ← umbrella, no models of its own
    manifest.json   { submodules: true }
    modules/
      products/     → operations.products
      inventory/    → operations.inventory
      sales/        → operations.sales
      purchase/     → operations.purchase
      shipping/     → operations.shipping

  accounting/                          ← peer top-level module
  reporting/                           ← cross-cutting analytics
```

A child can opt out of the namespace by declaring `"code": "@absolute"`
in its manifest — useful when a generic library lives under a folder for
organisational reasons but should still be referenced globally.

Order of operations on startup:
1. `discover()` scans `modules/*/manifest.json`
2. For each parent with `submodules: true`, recurses into its `./modules/`
3. Dependency-resolves the full flat list (`operations.inventory` depends
   on `operations.products`, etc.)
4. Initialises in dependency order

## 2. Products — three layers, not two

Odoo and ERPNext both fight the same problem: a `product` is sometimes
a master concept (one card on a shelf) and sometimes a sellable SKU
(small/red vs medium/blue). They model it as two layers, but then
serialized products (cars, machinery) get stuck with a third layer
bolted on via `stock.production.lot` + custom fields.

We make all three layers first-class:

| Layer | Table | What it represents |
|---|---|---|
| **Template** | `ops_product_templates` | The product concept ("2024 Toyota Camry", "Cotton T-Shirt") |
| **Variant**  | `ops_product_variants`  | The sellable SKU (Camry LE Pearl White, T-Shirt L Red) |
| **Instance** | `ops_product_instances` | A specific physical unit (only when tracking=serial/chassis/imei) — carries VIN, mileage, photos, etc. |

### Attributes (typed and pluggable)

Attributes have a **value type** (text / select / number / boolean /
date / color / swatch / image / range / relation). Each attribute value
row carries the canonical typed columns — so a "Color" value row holds
the hex AND an optional swatch image AND a display name, all queryable.

Result: a fabric swatch picker, a Pantone-style color grid, and a
free-text size all use the same schema. The UI renders the right widget
from `displayWidget`.

Per-instance attributes (`perInstance: true`) don't generate variants —
they live on the `ProductInstance` row instead. That's how "VIN" or
"chassis number" works without exploding into thousands of variants.

## 3. Inventory — unlimited-depth locations, pluggable tracking

### Locations as a single tree
Warehouse → Zone → Aisle → Rack → Shelf → Bin (and beyond — depth is
not limited). One table, parent FK, materialised path for fast subtree
queries. Internal AND virtual locations (customer / vendor / scrap /
transit) live in the same model with `usageType` distinguishing them —
identical to Odoo's pattern but with explicit `levelType` so the UI can
render a proper hierarchy view.

### Tracking is a registry, not an enum
`TrackingType` is a seedable table with `code`, validator regex, label,
and which custom detail view to render. Built-in seeds: `none`, `lot`,
`serial`, `chassis`, `imei`. Customers can register `mac_address`,
`container_no`, `license_key` — anything — without touching core code.

### StockUnit — the atomic stock object
One row per "thing sitting somewhere":
- serial/chassis/imei → one row per physical unit
- lot                 → one row per (lot × location)
- no tracking         → one row per (variant × location)

Carries quantity, location, status, **and per-unit attachments / photos
/ custom metadata / placement coordinates inside the bin**. Cars,
batteries, certified parts — anything that needs per-unit data lives here
without polluting the variant or product layer.

### Costing — seven methods, side-by-side
`standard`, `average`, `fifo`, `lifo`, `per_lot`, `per_serial`, `slv`
(Specific Lot Valuation). All wired into the same `CostingLayer` table —
the difference is just which layers a given issue consumes. SLV and
per-serial carry their landed cost through to COGS exactly, so a single
high-value unit (a luxury car) keeps its specific cost on the books.

### Realtime
Every confirmed `StockMove` emits on the in-process `eventBus`. The
existing WebSocket service has a per-warehouse room; tiles + kanbans
subscribe to `inventory:level_changed:{warehouseId}` and refresh in
place. No polling.

### Category-specific stock views
`ProductCategory.stockViewId` overrides the generic kanban. Cars get a
chassis-card view showing photos, VIN, mileage, color, plate # — books
get a cover grid — chemicals get a lot-expiry timeline. The same
`StockUnit` table powers all of them; only the view template differs.

## 4. Sales — first-class UTM and multi-touch

`SalesOrder` carries `utmSource` / `utmMedium` / `utmCampaign` /
`utmTerm` / `utmContent` / `utmReferrer` / `landingPage` / `deviceType`
at the top level. For multi-touch attribution, every interaction is
recorded in `ops_sales_touchpoints` — attribution model (first/last/
linear/time-decay) is a query over that table, so the same data can be
re-attributed when the model changes.

`AI hooks` (`aiScore`, `aiSuggestedDiscount`) are empty for now but
plug into the existing `agent/` module — the multi-agent graph can write
these fields.

## 5. Purchase — RFQ → PO → Receipt → Bill (3-way matching)

Single state machine on `PurchaseOrder`. Vendor-specific pricing,
quantity breaks, and lead times live on `ops_vendor_pricelists` so the
buying engine can pick the best vendor automatically. `billStatus`,
`receiptStatus`, and `state` together drive the 3-way match block.

## 6. Shipping — adapters, not hardcoded carriers

`Carrier` is a data row that carries the `code` of an adapter loaded by
name. New carriers = new adapter file + DB seed; zero core changes.
`DeliveryMethod` pricing supports fixed, weight, distance, table, and
formula modes. `TrackingEvent` is an append-only log so SLA reporting
and customer "where is my package" portals just query history.

## 7. Accounting — AI-first, real-time, multi-dimensional

### GL is a view, not a table
`JournalLine` is the source of truth. Account balances live on
`Account.realtimeBalance`, refreshed by an `afterSave` hook in the same
transaction as the line. Reports read these directly — no nightly close
required to "lock" numbers. The traditional "period close" is now just a
flag on `AccountingPeriod` that blocks back-dated posting; the numbers
themselves were always live.

### Every line is multi-dimensional
`JournalLine` columns: account, partner, project, department, branch,
product variant, campaign, analytic account, plus a free `customDims`
jsonb. A single revenue account can be pivoted by campaign × region ×
product line without polluting the CoA.

### Currency-safe
Every line stores amounts in both the entry currency and the company
currency, with the FX rate snapshot. Revaluation is just a re-pivot —
no batch process.

### AI hooks
- `JournalEntry.aiAnomalyScore` filled by the anomaly agent
- `BankStatementLine.aiSuggestedAccountId` / `aiSuggestedPartnerId` /
  `aiConfidence` for auto-reconciliation
- Existing MCP server exposes accounting models to LLMs, so
  "show me unusual journal entries from Q3" works natively

### PowerBI / Excel
Every report is queryable via:
- REST (`/api/v1/...`)
- GraphQL
- JSON-RPC (`model.search` / `model.search_read`)
- SOAP (auto-WSDL per model)
- OData v4 feed (via `rep_export_jobs` format=`odata`) — Excel "Get Data
  → From OData" connects directly
- Power BI Push (format=`powerbi_push`) — streaming dataset rows

## 8. Reporting — dynamic dashboards over any model

`Dataset` is a query spec over any model in `ModelRegistry`. Filters
support `{{var}}` placeholders that the dashboard's filter widgets bind
at runtime. Filter widgets are auto-generated from a JSON schema — date
fields become date-range pickers, selection fields become checkbox
groups, relation fields become typeahead pickers.

`Tile` references a dataset and adds visualisation config. Twelve chart
types built in (KPI / line / bar / column / area / pie / donut / table /
heatmap / funnel / gauge / map) plus `custom` which mounts any React
component from the widget registry.

`ExportJob` schedules recurring exports to xlsx / csv / pdf / Power BI
streaming datasets / OData feeds / S3 / webhook. All formats consume the
same dataset spec, so a tile and an Excel export and an OData feed
always show identical numbers.

## 9. What's left to build (next phases)

| Phase | Scope |
|---|---|
| 1 ✓ | Scaffolds for all modules with comprehensive schemas |
| 2 | Posting engine for accounting (Sales → AR + Tax + Revenue, Receipt → Inventory + AP + Tax, etc.) — listens on `eventBus`, emits balanced JournalEntries |
| 3 | Costing engine — receipt creates layers, issue consumes by method, posts COGS lines |
| 4 | Reservation engine — auto-reserve on SO confirm, FEFO/FIFO on pick |
| 5 | Carrier adapters (DHL, FedEx, Aramex, SMSA) |
| 6 | Bank statement importers (MT940, CSV, OFX) + AI auto-categorisation agent |
| 7 | Dashboard render engine + filter widget auto-generator |
| 8 | OData feed + PowerBI push adapters |
| 9 | Category-specific stock views (cars first, as the canonical example) |
| 10 | Tax engine — composable tax groups, jurisdiction lookup, e-invoicing |

Each phase is additive — the schemas above are the contract everything
else builds against.
