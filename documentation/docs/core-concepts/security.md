---
sidebar_position: 6
---

# Security

Tedred ERP implements a three-layer security system: Access Control Lists (ACL), Record Rules (row-level security), and Field Security (column-level security).

## Access Control (ACL)

ACL controls which CRUD operations a user can perform on a model.

### How It Works

Permissions are stored as strings in the format `{tableName}:{action}`:

```
sales_orders:create
sales_orders:read
sales_orders:update
sales_orders:delete
```

Each user's permissions are loaded at login and stored in `TenantContext.permissions`.

### Enforcement

```typescript
// In BaseModel CRUD methods, ACL is checked automatically:
AccessControl.enforce(tableName, 'create')  // Throws if denied
AccessControl.check(tableName, 'read')      // Returns boolean
```

### Superuser

A superuser has the permission `*:*` or `system:admin`, which bypasses all ACL checks.

### System Models

Models with `acl: false` in the `@Model` decorator bypass ACL entirely. These are system models that all users need access to:

```typescript
@Model({ tableName: 'views', acl: false })
export class View extends BaseModel { /* ... */ }
```

24 system models have ACL disabled: User, Session, Permission, Role, Group, View, Menu, Config, Setting, Language, Currency, Country, State, City, Sequence, App, Action, LogMessage, Timezone, PaperSize, ReportFolder, ReportTemplate, ImportMapping, ModuleData.

### Permission Assignment

Permissions are assigned to **Roles**, roles are assigned to **Groups**, and users belong to **Groups**:

```
User → UserGroup → Group → GroupRole → Role → RolePermission → Permission
```

## Record Rules (Row-Level Security)

Record rules restrict which specific records a user can access. They inject WHERE clauses into all queries.

### How It Works

Record rules are defined in the `record_rules` table with a domain filter:

```typescript
{
  name: 'Own Orders Only',
  model: 'sales_orders',          // Table name
  groups: ['sales_user'],          // Applies to these groups
  domain: [
    ['salespersonId', '=', '$user_id']
  ],
  active: true,
}
```

When a user in the `sales_user` group queries `sales_orders`, the engine automatically appends:

```sql
WHERE "salespersonId" = 'current-user-uuid'
```

### Domain Tuples

Each rule is an array of `[field, operator, value]` tuples:

```typescript
// Simple equality
['status', '=', 'active']

// Current user's records
['userId', '=', '$user_id']

// Current company's records
['companyId', '=', '$company_id']

// Multiple values
['status', 'in', ['draft', 'confirmed']]

// Pattern matching
['email', 'ilike', '%@company.com']
```

### Operators

| Operator | Description |
| -------- | ----------- |
| `=` | Equal |
| `!=` | Not equal |
| `>` | Greater than |
| `<` | Less than |
| `>=` | Greater than or equal |
| `<=` | Less than or equal |
| `in` | Value in array |
| `not in` | Value not in array |
| `like` | Case-sensitive pattern match |
| `ilike` | Case-insensitive pattern match |

### Special Values

These dynamic values are resolved at query time from the current user's context:

| Value | Description |
| ----- | ----------- |
| `$user_id` | Current user's ID |
| `$company_id` | Current user's company ID |
| `$department_id` | Current user's department ID |
| `$branch_id` | Current user's branch ID |

### Multiple Rules

When multiple record rules apply to a user (via different groups), they are combined with **OR** logic. This means the user sees records matching *any* of their applicable rules.

## Field Security

Field security controls which fields a user can read or write, based on their group membership.

### Defining Field Security

Add `readGroups` or `writeGroups` to any field definition:

```typescript
static schema = {
  name: { type: 'string', required: true },
  salary: {
    type: 'decimal',
    readGroups: ['hr_manager', 'admin'],   // Only these groups can see this field
    writeGroups: ['hr_manager'],            // Only HR managers can modify this field
  },
  ssn: {
    type: 'string',
    readGroups: ['admin'],                  // Only admins can see this field
    writeGroups: ['admin'],                 // Only admins can modify this field
  },
  notes: {
    type: 'text',
    writeGroups: ['manager', 'admin'],      // Anyone can read, only managers can edit
  },
}
```

### How It Works

The `FieldSecurity` module provides two filter functions:

- **`filterReadFields(fields, userGroups)`**: Removes fields the user cannot read from query results
- **`filterWriteFields(data, userGroups)`**: Strips fields the user cannot write from incoming data

These are called automatically in BaseModel's CRUD methods:

```
Read flow:  Query → Results → filterReadFields() → Return
Write flow: Input → filterWriteFields() → Validate → INSERT/UPDATE
```

### Behavior

- Fields without `readGroups`/`writeGroups` are accessible to everyone
- Superusers bypass field security
- If a field is not readable, it is completely absent from the response (not nulled)
- If a field is not writable, it is silently stripped from the input (no error thrown)

## Security in the Full Pipeline

Here's how all three layers work together during a typical read operation:

```
1. ACL Check        → Can this user READ this model at all?
2. Record Rules     → Which specific records can they see?
3. SQL Query        → Execute with injected WHERE clauses
4. Field Security   → Strip fields they can't read from results
5. Return           → Filtered, secure response
```

And during a write operation:

```
1. ACL Check        → Can this user CREATE/UPDATE this model?
2. Field Security   → Strip fields they can't write from input
3. Record Rules     → (For updates) Can they access this specific record?
4. Validation       → Check remaining fields are valid
5. SQL Mutation     → Execute INSERT/UPDATE
6. Return           → Filtered response
```
