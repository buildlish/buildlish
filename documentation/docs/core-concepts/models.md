---
sidebar_position: 2
---

# Models

Models are the foundation of Tedred ERP. Each model maps to a PostgreSQL table and defines its schema, relationships, and business logic.

## Defining a Model

```typescript
import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'departments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class Department extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 20 },
    name: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },
    companyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id' } },
    parentDepartmentId: { type: 'uuid', reference: { table: 'departments', field: 'id' } },
    managerId: { type: 'uuid', reference: { table: 'users', field: 'id' } },
    budget: { type: 'decimal', precision: 15, scale: 2 },
    status: {
      type: 'enum',
      enumName: 'department_status_enum',
      enum: ['active', 'inactive', 'reorganizing'],
      default: 'active',
    },
    email: { type: 'email' },
    phone: { type: 'phone' },
    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['code', 'companyId'], unique: true },
    { columns: ['parentDepartmentId'] },
    { columns: ['managerId'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    parentDepartment: { type: 'belongsTo', model: 'Department', foreignKey: 'parentDepartmentId' },
    subDepartments: { type: 'hasMany', model: 'Department', foreignKey: 'parentDepartmentId' },
    manager: { type: 'belongsTo', model: 'User', foreignKey: 'managerId' },
  }
}
```

## @Model Decorator Options

| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `tableName` | string | **required** | Database table name (lowercase plural, e.g., `'sales_orders'`) |
| `timestamps` | boolean | `false` | Auto-manage `created_at`, `updated_at` columns |
| `softDelete` | boolean | `false` | Use `deleted_at` instead of hard delete |
| `audit` | boolean | `false` | Track changes in audit log |
| `multiTenant` | boolean | `false` | Scope all queries to current tenant |
| `acl` | boolean | `true` | Enable access control checks. Set `false` for system models |
| `cache` | boolean | `false` | Enable query result caching |
| `mixins` | ModelMixin[] | `[]` | Schema and hook mixins to compose into this model |
| `underscored` | boolean | `false` | Convert camelCase fields to snake_case columns |

## Field Types

### Text Types

| Type | SQL | Description |
| ---- | --- | ----------- |
| `string` | VARCHAR(255) | Short text |
| `text` | TEXT | Long text |
| `char` | CHAR(n) | Fixed-length string |
| `varchar` | VARCHAR(n) | Variable-length string |

### Numeric Types

| Type | SQL | Description |
| ---- | --- | ----------- |
| `integer` | INTEGER | Whole number |
| `bigint` | BIGINT | Large whole number |
| `smallint` | SMALLINT | Small whole number |
| `decimal` | DECIMAL(p,s) | Exact decimal (use `precision` and `scale`) |
| `float` | FLOAT | Floating point |
| `double` | DOUBLE PRECISION | Double precision float |
| `serial` | SERIAL | Auto-incrementing integer |

### Date/Time Types

| Type | SQL | Description |
| ---- | --- | ----------- |
| `date` | DATE | Date only |
| `time` | TIME | Time only |
| `timestamp` | TIMESTAMP | Date + time without timezone |
| `timestamptz` | TIMESTAMPTZ | Date + time with timezone |
| `interval` | INTERVAL | Time interval |

### Other Types

| Type | SQL | Description |
| ---- | --- | ----------- |
| `boolean` | BOOLEAN | True/false |
| `uuid` | UUID | Universally unique identifier |
| `json` | JSON | JSON data |
| `jsonb` | JSONB | Binary JSON (indexable, recommended) |
| `enum` | Custom ENUM | Enumerated values |
| `array` | ARRAY | PostgreSQL array |
| `bytea` | BYTEA | Binary data |
| `inet` | INET | IP address |
| `money` | MONEY | Currency amount |

### Custom/Alias Types

| Type | SQL | Description |
| ---- | --- | ----------- |
| `email` | VARCHAR(255) | Email with validation |
| `url` | TEXT | URL with validation |
| `phone` | VARCHAR(50) | Phone number |
| `password` | VARCHAR(255) | Hashed password |
| `slug` | VARCHAR(255) | URL-safe string |
| `color` | VARCHAR(7) | Hex color code |
| `number` | INTEGER | Alias for integer |
| `datetime` | TIMESTAMPTZ | Alias for timestamptz |

## Field Definition Options

```typescript
{
  type: 'string',           // Required — field type (see above)
  required: true,            // NOT NULL constraint
  unique: true,              // UNIQUE constraint
  primary: true,             // PRIMARY KEY
  default: 'active',         // DEFAULT value (SQL expression or literal)
  length: 100,               // VARCHAR length
  precision: 15,             // DECIMAL precision
  scale: 2,                  // DECIMAL scale
  index: true,               // Create index on this field

  // Foreign key
  reference: {
    table: 'companies',      // Referenced table
    field: 'id',             // Referenced column (default: 'id')
    onDelete: 'CASCADE',     // CASCADE | SET NULL | RESTRICT | NO ACTION
    onUpdate: 'CASCADE',
  },

  // Enum
  enum: ['draft', 'active', 'archived'],
  enumName: 'status_enum',  // PostgreSQL enum type name

  // Selection (frontend dropdown, stored as string)
  selection: [
    ['draft', 'Draft'],
    ['active', 'Active'],
  ],

  // Array type
  array: true,
  arrayType: 'string',      // Element type

  // Computed field
  compute: 'computeTotal',  // Static method name
  depends: ['qty', 'price'],// Recompute when these change
  virtual: true,             // true = not stored in DB, false = stored

  // Translation
  translate: true,           // Store as JSONB keyed by locale

  // Security
  readGroups: ['admin'],     // Only these groups can read this field
  writeGroups: ['admin'],    // Only these groups can write this field
}
```

## Model Registration

Models are registered via a barrel file in your module:

```typescript
// modules/sales/models/index.ts
import { ModelRegistry } from '@tedred/core'
import { SalesOrder } from './SalesOrder.model'
import { SalesOrderLine } from './SalesOrderLine.model'
import { SalesQuotation } from './SalesQuotation.model'

export const registerSalesModels = async (): Promise<void> => {
  const models = [SalesOrder, SalesOrderLine, SalesQuotation]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}

export { SalesOrder, SalesOrderLine, SalesQuotation }
```

:::warning
ModelRegistry keys are **table names** (e.g., `'sales_orders'`), not class names.
:::

## CRUD Methods

All models inherit these static methods from `BaseModel`:

### Create

```typescript
const order = await SalesOrder.create({
  name: 'SO-001',
  customerId: 'uuid-here',
  status: 'draft',
})
```

### Read

```typescript
// Find by ID
const order = await SalesOrder.findById('uuid-here')

// Find one record
const order = await SalesOrder.findOne({ where: { name: 'SO-001' } })

// Find all with options
const orders = await SalesOrder.findAll({
  where: { status: 'confirmed' },
  orderBy: { createdAt: 'desc' },
  limit: 20,
  offset: 0,
})

// Count
const total = await SalesOrder.count({ where: { status: 'draft' } })

// Check existence
const exists = await SalesOrder.exists({ where: { name: 'SO-001' } })
```

### Update

```typescript
const updated = await SalesOrder.update('uuid-here', {
  status: 'confirmed',
})
```

### Delete

```typescript
// Soft delete (if softDelete: true)
await SalesOrder.delete('uuid-here')

// Restore soft-deleted
await SalesOrder.restore('uuid-here')
```

## QueryOptions

| Option | Type | Description |
| ------ | ---- | ----------- |
| `where` | `Record<string, any>` | Filter conditions |
| `orderBy` | `Record<string, 'asc' \| 'desc'>` | Sort order |
| `limit` | `number` | Max records to return |
| `offset` | `number` | Skip N records |
| `cursor` | `{ after?, before?, field? }` | Cursor-based pagination |
| `select` | `string[]` | Fields to include |
| `exclude` | `string[]` | Fields to exclude |
| `distinct` | `boolean \| string[]` | Distinct query |
| `groupBy` | `string[]` | Group by fields |
| `lock` | `'update' \| 'share'` | Row locking |
| `raw` | `boolean` | Return raw DB rows |

## Indexes

```typescript
static indexes = [
  { columns: ['companyId'] },                          // Simple index
  { columns: ['code', 'companyId'], unique: true },    // Unique composite
  { columns: ['metadata'], type: 'gin' },              // GIN index for JSONB
]
```

## Relations

```typescript
static relations = {
  // Many-to-one (this model has a FK)
  customer: { type: 'belongsTo', model: 'Company', foreignKey: 'customerId' },

  // One-to-many (other model has FK to this)
  lines: { type: 'hasMany', model: 'SalesOrderLine', foreignKey: 'orderId' },

  // Self-referencing
  parent: { type: 'belongsTo', model: 'Department', foreignKey: 'parentDepartmentId' },
  children: { type: 'hasMany', model: 'Department', foreignKey: 'parentDepartmentId' },
}
```

## Schema Mixins

Mixins let you share schema fields and hooks across multiple models:

```typescript
// Define a mixin
const DocumentMixin: ModelMixin = {
  schema: {
    reference: { type: 'string', length: 100 },
    notes: { type: 'text' },
    attachments: { type: 'jsonb' },
  },
  hooks: {
    beforeCreate: async (data) => {
      // Auto-generate reference number
      return data
    },
  },
}

// Use in a model
@Model({
  tableName: 'invoices',
  mixins: [DocumentMixin],
})
export class Invoice extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    amount: { type: 'decimal', precision: 15, scale: 2 },
    // reference, notes, attachments come from DocumentMixin
  }
}
```

Mixin behavior:

- Mixin schema fields are merged into the model schema
- Model's own fields **win** over mixin fields (if both define the same field)
- Mixin hooks run **before** the model's own hooks
- Multiple mixins compose in order
