---
sidebar_position: 5
---

# Business Logic

Tedred ERP provides several mechanisms for implementing business logic: lifecycle hooks, computed fields, onchange handlers, workflows, server actions, and sequences.

## Lifecycle Hooks

Every model inherits six hook methods from `BaseModel`. Override them to run custom logic during CRUD operations.

| Hook | Trigger | Use Case |
| ---- | ------- | -------- |
| `beforeCreate(data)` | Before INSERT | Validate, transform, auto-generate fields |
| `afterCreate(record)` | After INSERT | Send notifications, create related records |
| `beforeUpdate(id, data)` | Before UPDATE | Validate transitions, enforce rules |
| `afterUpdate(record)` | After UPDATE | Sync related records, trigger workflows |
| `beforeDelete(id)` | Before DELETE | Check dependencies, prevent deletion |
| `afterDelete(id)` | After DELETE | Clean up related data |

### Example

```typescript
@Model({ tableName: 'sales_orders', timestamps: true, softDelete: true })
export class SalesOrder extends BaseModel {
  static schema = { /* ... */ }

  protected static async beforeCreate(data: Record<string, any>) {
    // Auto-generate order number
    if (!data.name) {
      const { SequenceService } = await import('@tedred/core')
      data.name = await SequenceService.getNext('sales.order')
    }
    return data
  }

  protected static async afterCreate(record: Record<string, any>) {
    // Log the creation
    const { logger } = await import('@tedred/core')
    logger.info(`Sales order ${record.name} created`)
  }

  protected static async beforeDelete(id: string) {
    // Prevent deleting confirmed orders
    const order = await this.findById(id)
    if (order?.status === 'confirmed') {
      throw new Error('Cannot delete a confirmed order')
    }
  }
}
```

### Hook Execution Order

When mixins are used, hooks compose in this order:

1. **Mixin hooks** (in order of the `mixins` array)
2. **Model's own hooks**

Each hook receives the output of the previous one, allowing data transformation chaining.

## Computed Fields

Computed fields derive their value from other fields. They come in two types:

### Virtual Computed (Not Stored)

Virtual fields are resolved at read time in `transformRow()`. They are never stored in the database.

```typescript
static schema = {
  firstName: { type: 'string' },
  lastName: { type: 'string' },
  fullName: {
    type: 'string',
    compute: 'computeFullName',  // Method name
    virtual: true,                // NOT stored in DB
  },
}

static computeFullName(row: Record<string, any>) {
  return `${row.firstName || ''} ${row.lastName || ''}`.trim()
}
```

### Stored Computed (Persisted)

Stored computed fields are saved in the database and recomputed when their dependencies change.

```typescript
static schema = {
  quantity: { type: 'decimal' },
  unitPrice: { type: 'decimal' },
  subtotal: {
    type: 'decimal',
    compute: 'computeSubtotal',  // Method name
    depends: ['quantity', 'unitPrice'],  // Recompute when these change
    // virtual is NOT set → stored in DB
  },
}

static async computeSubtotal(row: Record<string, any>) {
  return (row.quantity || 0) * (row.unitPrice || 0)
}
```

Key differences:

| | Virtual | Stored |
| - | ------- | ------ |
| In database | No | Yes |
| Recomputed | Every read | On create/update when deps change |
| Method | Synchronous | Can be async (query DB) |
| Searchable | No | Yes |
| View enricher | Sets `readonly: true` | Sets `readonly: true` |

## Onchange Handlers

Onchange handlers compute field values reactively when a watched field changes. They run during both API calls and form interactions.

### Defining Onchange

```typescript
@Model({ tableName: 'sales_orders' })
export class SalesOrder extends BaseModel {
  static schema = { /* ... */ }

  // Map: watched field → handler method name
  static onchange = {
    customerId: 'onCustomerChange',
    currencyId: 'onCurrencyChange',
  }

  static async onCustomerChange(record: Record<string, any>) {
    // When customer changes, auto-fill related fields
    const customer = await Company.findById(record.customerId)
    return {
      shippingStreet: customer?.street,
      shippingCity: customer?.city,
      paymentTerms: customer?.defaultPaymentTerms,
    }
  }

  static async onCurrencyChange(record: Record<string, any>) {
    const currency = await Currency.findById(record.currencyId)
    return {
      currencySymbol: currency?.symbol,
    }
  }
}
```

### How Onchange Works

1. **Frontend**: When a watched field changes, the form sends `POST /api/v1/:model/onchange` with `{ record, changes }`
2. **Backend**: Identifies which handlers to fire based on `changes` keys
3. **Response**: Returns `{ values }` -- field values to merge into the form
4. **Merge rule**: User-explicit values always win. Onchange never overwrites fields the user has already set.

### During Create/Update

Onchange also runs server-side during `create()` and `update()`:

- **Create**: Fires for all watched fields present in the data
- **Update**: Fires only when the watched field value actually changed

## Workflow Engine

Workflows define state machines on models, controlling allowed status transitions.

### Defining a Workflow

```typescript
@Model({ tableName: 'sales_orders' })
export class SalesOrder extends BaseModel {
  static schema = {
    status: {
      type: 'enum',
      enum: ['draft', 'confirmed', 'shipped', 'done', 'cancelled'],
      default: 'draft',
    },
    // ... other fields
  }

  static workflow = {
    field: 'status',  // The field that holds the state
    states: {
      draft:     { label: 'Draft', color: 'gray' },
      confirmed: { label: 'Confirmed', color: 'blue' },
      shipped:   { label: 'Shipped', color: 'orange' },
      done:      { label: 'Done', color: 'green' },
      cancelled: { label: 'Cancelled', color: 'red' },
    },
    transitions: [
      { from: 'draft', to: 'confirmed', label: 'Confirm', groups: ['sales_manager'] },
      { from: 'confirmed', to: 'shipped', label: 'Ship' },
      { from: 'shipped', to: 'done', label: 'Mark Done' },
      { from: ['draft', 'confirmed'], to: 'cancelled', label: 'Cancel', guard: 'canCancel' },
      { from: 'cancelled', to: 'draft', label: 'Reset to Draft' },
    ],
    onTransition: 'handleTransition',  // Optional callback
  }

  static async canCancel(record: Record<string, any>): Promise<boolean> {
    // Guard: only allow cancel if no shipments exist
    return !record.hasShipments
  }

  static async handleTransition(record: any, from: string, to: string) {
    if (to === 'confirmed') {
      // Generate sequence number on confirmation
      const { SequenceService } = await import('@tedred/core')
      record.name = await SequenceService.getNext('sales.order')
    }
  }
}
```

### Transition Options

| Field | Type | Description |
| ----- | ---- | ----------- |
| `from` | `string \| string[]` | Source state(s) |
| `to` | `string` | Target state |
| `label` | `string` | Button label in the UI |
| `groups` | `string[]` | Only these user groups can trigger this transition |
| `guard` | `string` | Static method name returning `boolean` -- if `false`, transition is blocked |

### Workflow Validation

The workflow engine validates transitions in `BaseModel.update()` before the state field changes. If the transition is not allowed, it throws a `WorkflowTransitionError`.

```typescript
// This will throw if status transition from 'done' to 'draft' is not defined
await SalesOrder.update(id, { status: 'draft' })
```

### Available Transitions API

The frontend can query which transitions are available for the current record:

```typescript
const transitions = WorkflowEngine.getAvailableTransitions(model, currentState, userGroups)
// Returns: [{ from: 'draft', to: 'confirmed', label: 'Confirm' }, ...]
```

## Server Actions

Server actions are named business methods exposed via the API and triggered from UI buttons.

### Defining Actions

```typescript
@Model({ tableName: 'sales_orders' })
export class SalesOrder extends BaseModel {
  static actions = {
    confirm: {
      label: 'Confirm Order',
      method: 'actionConfirm',
      confirm: 'Are you sure you want to confirm this order?',
      multi: false,           // Can be called on multiple records at once
      states: ['draft'],      // Only available in these states
      groups: ['sales_user'], // Only these groups can execute
    },
    send_email: {
      label: 'Send by Email',
      method: 'actionSendEmail',
      multi: true,
    },
  }

  static async actionConfirm(ids: string[], params?: any) {
    for (const id of ids) {
      await this.update(id, { status: 'confirmed' })
    }
    return { message: `${ids.length} order(s) confirmed` }
  }

  static async actionSendEmail(ids: string[], params?: any) {
    // Send email logic
    return { message: 'Emails sent' }
  }
}
```

### API Endpoints

```
POST /api/v1/sales_orders/action/actionConfirm
Body: { ids: ['uuid-1', 'uuid-2'], params: {} }
Response: { success: true, data: { message: '2 order(s) confirmed' } }

GET /api/v1/sales_orders/actions
Response: { success: true, data: [{ name: 'confirm', label: 'Confirm Order', ... }] }
```

## Sequence Service

The sequence service generates auto-incrementing document numbers with configurable patterns.

### Configuration

Sequences are defined in the `sequences` table:

```typescript
{
  code: 'sales.order',
  name: 'Sales Order',
  prefix: 'SO-{YYYY}-',
  padding: 6,
  nextValue: 1,
  resetPeriod: 'yearly',  // 'daily' | 'monthly' | 'yearly' | null
}
```

### Usage

```typescript
import { SequenceService } from '@tedred/core'

// Get the next number (thread-safe, uses SELECT ... FOR UPDATE)
const number = await SequenceService.getNext('sales.order')
// → "SO-2026-000001"

// Preview without consuming
const preview = await SequenceService.preview('sales.order')
// → "SO-2026-000001" (does not increment)
```

### Date Tokens

| Token | Description | Example |
| ----- | ----------- | ------- |
| `{YYYY}` | Four-digit year | 2026 |
| `{YY}` | Two-digit year | 26 |
| `{MM}` | Two-digit month | 03 |
| `{DD}` | Two-digit day | 15 |
| `{VALUE}` | The padded sequence number | 000042 |

### Reset Periods

| Period | Behavior |
| ------ | -------- |
| `daily` | Counter resets to 1 each day |
| `monthly` | Counter resets to 1 each month |
| `yearly` | Counter resets to 1 each year |
| `null` | Never resets |

## Full Create Pipeline

When `Model.create(data)` is called, the following steps execute in order:

```
1. ACL Check          → AccessControl.enforce(tableName, 'create')
2. Field Security     → FieldSecurity.filterWriteFields(data)
3. beforeCreate Hook  → Model + mixin hooks
4. Stored Computed    → Recompute fields where depends are present
5. Onchange          → Fire handlers for all watched fields in data
6. Validation        → Check required fields, types, constraints
7. Virtual Strip     → Remove virtual fields before SQL
8. INSERT            → Execute SQL INSERT
9. transformRow      → Resolve virtual computed fields
10. Events           → Emit 'record:created' WebSocket event
11. afterCreate Hook → Model + mixin hooks
```
