---
sidebar_position: 3
---

# Views

Views are JSON definitions stored in the database that describe how a model's data is displayed in the UI. They are seeded from TypeScript files during module startup and served to the frontend via the `/api/views/:model/:type` endpoint.

## View Types

| Type | Description |
| ---- | ----------- |
| `list` | Tabular view with columns, pagination, sorting, and filters |
| `form` | Detail view with a layout of fields, tabs, and action buttons |
| `kanban` | Card-based board grouped by a many2one or enum field |
| `calendar` | Calendar view showing records as events |

## View Definition Structure

Every view has this top-level shape:

```typescript
{
  id: 'salesorder.list',         // Unique view ID (model.type)
  name: 'Sales Orders',          // Display name
  model: 'SalesOrder',           // PascalCase model name
  type: 'list',                  // list | form | kanban | calendar
  module: 'sales',              // Owning module code
  is_default: true,              // Default view for this model+type
  definition: { ... }            // The full view definition (see below)
}
```

The `definition` object contains the actual view configuration. Its shape varies by view type.

## List View

A list view defines the columns displayed in the table, along with filters, sort order, and CRUD permissions.

```typescript
definition: {
  id: 'salesorder.list',
  name: 'Sales Orders',
  type: 'list',
  model: 'SalesOrder',
  fields: {
    name:           { type: 'string', string: 'Order Number' },
    customerId:     { type: 'many2one', string: 'Customer', relation: 'companies' },
    salespersonId:  { type: 'many2one', string: 'Salesperson', relation: 'users' },
    orderDate:      { type: 'date', string: 'Order Date' },
    untaxedAmount:  { type: 'decimal', string: 'Untaxed Amount' },
    totalAmount:    { type: 'decimal', string: 'Total' },
    status:         { type: 'enum', string: 'Status', widget: 'badge' },
    priority:       { type: 'enum', string: 'Priority', widget: 'badge' },
  },
  search: true,
  create: true,
  edit: true,
  delete: true,
  filters: [
    { id: 'my', name: 'My Orders', domain: [], default: true },
    { id: 'draft', name: 'Draft', domain: [['status', '=', 'draft']] },
    { id: 'confirmed', name: 'Confirmed', domain: [['status', '=', 'confirmed']] },
    { id: 'all', name: 'All', domain: [] },
  ],
  orderBy: ['orderDate'],
  limit: 20,
}
```

### List View Options

| Option | Type | Description |
| ------ | ---- | ----------- |
| `fields` | `Record<string, FieldDef>` | Column definitions (key = field name) |
| `search` | `boolean` | Show the search bar |
| `create` | `boolean` | Show the New button |
| `edit` | `boolean` | Allow inline editing |
| `delete` | `boolean` | Allow record deletion |
| `filters` | `Filter[]` | Predefined filter tabs |
| `orderBy` | `string[]` | Default sort fields |
| `limit` | `number` | Records per page (default: 20) |

### Filters

Filters are predefined domain clauses the user can toggle.

```typescript
{ id: 'draft', name: 'Draft', domain: [['status', '=', 'draft']], default: false }
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `id` | `string` | Unique filter identifier |
| `name` | `string` | Display label |
| `domain` | `DomainTuple[]` | Array of `[field, operator, value]` tuples |
| `default` | `boolean` | Active by default when the view loads |

## Form View

Form views define a rich layout with header fields, tabbed sections, footer elements, and toolbar actions.

### Layout System

The form layout uses three regions: **header**, **tabs**, and **footer**.

```typescript
layout: {
  header: [GroupDefinition, ...],
  tabs: [TabDefinition, ...],
  footer: [GroupDefinition, ...],
}
```

#### GroupDefinition

A group renders a titled section with a CSS grid of fields.

```typescript
{
  string: 'Sales',              // Group title (optional)
  columns: 2,                   // Grid columns (default: 1)
  fields: ['salespersonId', 'teamId', 'currencyId']
}
```

#### TabDefinition

A tab contains one or more groups, rendered as ShadCN Tabs.

```typescript
{
  name: 'Order Lines',
  groups: [
    { columns: 1, fields: ['lines'] },
    { string: 'Amounts', columns: 3, fields: ['untaxedAmount', 'taxAmount', 'totalAmount'] },
  ]
}
```

### Full Form View Example

```typescript
definition: {
  id: 'salesorder.form',
  name: 'Sales Order',
  type: 'form',
  model: 'SalesOrder',
  edit: true,
  toolbar: {
    actions: [
      {
        id: 'confirm', name: 'Confirm', type: 'object',
        method: 'confirm', icon: 'check', variant: 'default',
        primary: true, domain: [['status', '=', 'draft']],
      },
      {
        id: 'send_email', name: 'Send by Email', type: 'action',
        icon: 'mail', variant: 'outline', primary: true,
      },
      {
        id: 'cancel', name: 'Cancel Order', type: 'object',
        method: 'cancel', icon: 'x', variant: 'destructive',
        primary: false,
        confirm: 'Are you sure you want to cancel this order?',
        domain: [['status', 'in', ['draft', 'confirmed']]],
      },
    ],
  },
  fields: {
    name:       { type: 'string', string: 'Order Number', required: true },
    customerId: { type: 'many2one', string: 'Customer', relation: 'companies', required: true },
    orderDate:  { type: 'date', string: 'Order Date' },
    status:     { type: 'enum', string: 'Status' },
    lines: {
      type: 'one2many',
      string: 'Order Lines',
      relation: 'sales_order_lines',
      foreignKey: 'orderId',
      columns: {
        productName:   { type: 'string', string: 'Product', required: true },
        quantity:      { type: 'decimal', string: 'Qty', width: 80 },
        unitPrice:     { type: 'decimal', string: 'Unit Price', width: 100 },
        discount:      { type: 'decimal', string: 'Disc %', width: 80 },
        taxRate:       { type: 'decimal', string: 'Tax %', width: 80 },
        subtotal:      { type: 'decimal', string: 'Subtotal', readonly: true, width: 100 },
      },
      compute: {
        subtotal: '(quantity || 0) * (unitPrice || 0) * (1 - (discount || 0) / 100)',
      },
      totals: {
        untaxedAmount: { sum: 'subtotal' },
        taxAmount: { sum: 'taxAmount' },
        totalAmount: { sum: 'total' },
      },
    },
    chatter: { widget: 'chatter' },
  },
  layout: {
    header: [
      { columns: 2, fields: ['name', 'reference', 'customerId', 'status', 'orderDate', 'commitmentDate'] }
    ],
    tabs: [
      { name: 'Order Lines', groups: [
        { columns: 1, fields: ['lines'] },
        { string: 'Amounts', columns: 3, fields: ['untaxedAmount', 'taxAmount', 'totalAmount'] },
      ]},
      { name: 'Other Info', groups: [
        { string: 'Sales', columns: 2, fields: ['salespersonId', 'teamId', 'currencyId'] },
        { string: 'Terms', columns: 2, fields: ['paymentTerms', 'deliveryTerms'] },
      ]},
      { name: 'Shipping', groups: [
        { string: 'Shipping Address', columns: 2, fields: ['shippingStreet', 'shippingCity', 'shippingState', 'shippingZip', 'shippingCountry'] },
      ]},
      { name: 'Notes', groups: [
        { string: 'Terms & Conditions', columns: 1, fields: ['notes'] },
        { string: 'Internal Notes', columns: 1, fields: ['internalNotes'] },
      ]},
    ],
    footer: [
      { fields: ['chatter'] }
    ],
  },
}
```

### Toolbar Actions

Toolbar actions appear as buttons at the top of the form view.

```typescript
toolbar: {
  actions: [
    {
      id: 'confirm',
      name: 'Confirm',
      type: 'object',               // 'object' | 'action' | 'print'
      method: 'confirm',            // Server action method name
      icon: 'check',                // Lucide icon name
      variant: 'default',           // 'default' | 'outline' | 'destructive'
      primary: true,                // Show prominently vs. in overflow menu
      confirm: 'Are you sure?',     // Confirmation dialog text (optional)
      domain: [['status', '=', 'draft']],  // Only show when condition matches
    },
  ]
}
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `id` | `string` | Unique action identifier |
| `name` | `string` | Button label |
| `type` | `'object' \| 'action' \| 'print'` | `object` calls a server action, `action` opens a wizard, `print` generates a report |
| `method` | `string` | Server action method name (required for `type: 'object'`) |
| `icon` | `string` | Lucide icon name |
| `variant` | `string` | ShadCN button variant |
| `primary` | `boolean` | `true` = always visible, `false` = in dropdown menu |
| `confirm` | `string` | If set, shows a confirmation dialog before executing |
| `domain` | `DomainTuple[]` | Conditional visibility based on current record values |

### One2Many Inline Lines

One2many fields render as an editable table inside the form. Define them with `columns`, optional `compute` expressions, and `totals` aggregations.

```typescript
lines: {
  type: 'one2many',
  string: 'Order Lines',
  relation: 'sales_order_lines',    // Table name of the child model
  foreignKey: 'orderId',            // FK column on the child model
  columns: {
    productName:   { type: 'string', string: 'Product', required: true },
    quantity:      { type: 'decimal', string: 'Qty', width: 80 },
    unitPrice:     { type: 'decimal', string: 'Unit Price', width: 100 },
    discount:      { type: 'decimal', string: 'Disc %', width: 80 },
    subtotal:      { type: 'decimal', string: 'Subtotal', readonly: true, width: 100 },
  },
  compute: {
    subtotal: '(quantity || 0) * (unitPrice || 0) * (1 - (discount || 0) / 100)',
  },
  totals: {
    untaxedAmount: { sum: 'subtotal' },
  },
}
```

| Option | Type | Description |
| ------ | ---- | ----------- |
| `relation` | `string` | Table name of the related model |
| `foreignKey` | `string` | Foreign key column on the child model |
| `columns` | `Record<string, FieldDef>` | Column definitions for the inline table |
| `compute` | `Record<string, string>` | JavaScript expressions auto-evaluated on each row |
| `totals` | `Record<string, { sum: string }>` | Aggregate totals mapped to parent form fields |

## Kanban View

Kanban views display records as cards grouped by a many2one or enum field.

```typescript
definition: {
  id: 'crmlead.kanban',
  name: 'Pipeline',
  type: 'kanban',
  model: 'CrmLead',
  fields: {
    name:             { type: 'string', string: 'Name' },
    contactName:      { type: 'string', string: 'Contact' },
    companyName:      { type: 'string', string: 'Company' },
    stageId:          { type: 'many2one', string: 'Stage', relation: 'crm_stages' },
    userId:           { type: 'many2one', string: 'Salesperson', relation: 'users' },
    expectedRevenue:  { type: 'decimal', string: 'Expected Revenue' },
    priority:         { type: 'enum', string: 'Priority', widget: 'badge' },
  },
  groupBy: 'stageId',
  titleField: 'name',
  cardFields: ['contactName', 'companyName', 'expectedRevenue', 'expectedCloseDate', 'priority'],
  aggregateField: 'expectedRevenue',
  search: true,
  create: true,
  edit: true,
  delete: true,
}
```

| Option | Type | Description |
| ------ | ---- | ----------- |
| `groupBy` | `string` | Field to group cards by (typically a many2one or enum) |
| `titleField` | `string` | Field displayed as the card title |
| `cardFields` | `string[]` | Fields displayed on each card |
| `aggregateField` | `string` | Numeric field to sum at the top of each column |

## Calendar View

Calendar views render records as events on a monthly/weekly/daily calendar.

```typescript
definition: {
  id: 'activity.calendar',
  name: 'Activities',
  type: 'calendar',
  model: 'Activity',
  fields: {
    summary:    { type: 'string', string: 'Summary' },
    dateStart:  { type: 'datetime', string: 'Start' },
    dateEnd:    { type: 'datetime', string: 'End' },
    userId:     { type: 'many2one', string: 'Assigned To', relation: 'users' },
    status:     { type: 'enum', string: 'Status' },
  },
  dateStart: 'dateStart',
  dateEnd: 'dateEnd',
  titleField: 'summary',
  colorField: 'status',
}
```

| Option | Type | Description |
| ------ | ---- | ----------- |
| `dateStart` | `string` | Field containing the event start date/time |
| `dateEnd` | `string` | Field containing the event end date/time |
| `titleField` | `string` | Field displayed as the event label |
| `colorField` | `string` | Field used to determine the event color |

## Field Definitions in Views

Each field in a view definition has these properties:

```typescript
{
  type: 'many2one',            // Field type
  string: 'Customer',         // Display label
  relation: 'companies',      // Table name for relational fields (REQUIRED for many2one)
  required: true,              // Mark field as required in forms
  readonly: true,              // Prevent editing
  widget: 'badge',            // Override the default widget
  width: 100,                 // Column width in pixels (for list/one2many columns)
  translate: true,             // Enable translation editing
}
```

:::warning
Many2one fields **must** include the `relation` property with the related table name. Without it, the Many2OneField component cannot fetch dropdown options.

```typescript
// Correct
customerId: { type: 'many2one', string: 'Customer', relation: 'companies' }

// Wrong - dropdown will be empty
customerId: { type: 'many2one', string: 'Customer' }
```
:::

## View Enrichment

When views are served to the frontend, the **view enricher** (`packages/core/src/model/viewEnricher.ts`) merges additional metadata from the model schema into the view definition:

- **`enum`** and **`selection`** values from the model schema
- **`translate: true`** flag for translatable fields
- **`readonly: true`** for computed/virtual fields
- **`reference`** information for relational fields

This means view definitions can be kept minimal -- the enricher fills in details the frontend needs.

## File Organization

Views are defined in TypeScript files within each module's `views/` directory:

```
modules/sales/views/
├── order.views.ts          # Sales Order list + form views
├── quotation.views.ts      # Quotation list + form views
└── index.ts                # Barrel export
```

```typescript
// modules/sales/views/index.ts
export { orderViews } from './order.views'
export { quotationViews } from './quotation.views'
```

Views are seeded into the `views` database table during module startup. The module class imports its views and passes them to the view seeder, making them available via the API.

## Auto Layout

If a form view does not provide a `layout` property, the FormView component automatically generates one using the `autoLayout()` function. It groups all fields into a single tab with a two-column grid. Explicit layouts are recommended for any non-trivial form.
