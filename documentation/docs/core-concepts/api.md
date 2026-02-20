---
sidebar_position: 7
---

# REST API

Tedred ERP auto-generates a full REST API for every registered model. Routes are mounted by `ApiRouter.mount()` during module initialization.

## Auto-Generated Endpoints

For each model (e.g., `sales_orders`), these endpoints are created:

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/v1/sales_orders` | List records (paginated) |
| `GET` | `/api/v1/sales_orders/:id` | Get a single record |
| `POST` | `/api/v1/sales_orders` | Create a record |
| `PUT` | `/api/v1/sales_orders/:id` | Update a record |
| `DELETE` | `/api/v1/sales_orders/:id` | Delete a record (soft or hard) |
| `POST` | `/api/v1/sales_orders/bulk` | Bulk create/update |
| `GET` | `/api/v1/sales_orders/count` | Count records |
| `POST` | `/api/v1/sales_orders/action/:method` | Execute a server action |
| `GET` | `/api/v1/sales_orders/actions` | List available actions |
| `POST` | `/api/v1/sales_orders/onchange` | Trigger onchange handlers |
| `POST` | `/api/v1/sales_orders/import` | Import records from CSV/Excel |
| `GET` | `/api/v1/sales_orders/export` | Export records |
| `GET` | `/api/v1/sales_orders/report/:reportId` | Generate a report |

## Mounting the API

In your module class:

```typescript
static async generateApis(app: Express): Promise<void> {
  const { ApiRouter } = await import('@tedred/core')
  await ApiRouter.mount(app, {
    prefix: '/api/v1',
    enableAuth: true,
    enableValidation: true,
    enablePagination: true,
    enableSorting: true,
    enableFiltering: true,
  })
}
```

### Mount Options

| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `prefix` | `string` | `'/api/v1'` | URL prefix for all routes |
| `enableAuth` | `boolean` | `true` | Require authentication |
| `enableValidation` | `boolean` | `true` | Validate request bodies against model schema |
| `enablePagination` | `boolean` | `true` | Enable pagination on list endpoints |
| `enableSorting` | `boolean` | `true` | Enable sort query parameter |
| `enableFiltering` | `boolean` | `true` | Enable filter query parameters |

## Pagination

### Offset-Based (Default)

```
GET /api/v1/sales_orders?page=1&limit=20
```

Response:

```json
{
  "success": true,
  "data": [ /* records */ ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

### Cursor-Based

For large datasets, use cursor pagination:

```
GET /api/v1/sales_orders?cursor_after=<last-record-id>&limit=20
```

Response:

```json
{
  "success": true,
  "data": [ /* records */ ],
  "meta": {
    "limit": 20,
    "hasNext": true,
    "hasPrev": true,
    "nextCursor": "uuid-of-last-record",
    "prevCursor": "uuid-of-first-record"
  }
}
```

## Sorting

Use the `sort` query parameter. Prefix with `-` for descending order:

```
GET /api/v1/sales_orders?sort=name              # ASC by name
GET /api/v1/sales_orders?sort=-createdAt         # DESC by createdAt
GET /api/v1/sales_orders?sort=status,-orderDate  # Multi-field sort
```

## Filtering

Pass field values as query parameters:

```
GET /api/v1/sales_orders?status=draft
GET /api/v1/sales_orders?status=draft&companyId=<uuid>
```

### Domain Filters

For advanced filtering, use the `domain` parameter with JSON-encoded domain tuples:

```
GET /api/v1/sales_orders?domain=[["status","in",["draft","confirmed"]],["totalAmount",">",1000]]
```

## Request/Response Format

### Create

```
POST /api/v1/sales_orders
Content-Type: application/json

{
  "name": "SO-001",
  "customerId": "uuid-here",
  "status": "draft"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "id": "generated-uuid",
    "name": "SO-001",
    "customerId": "uuid-here",
    "status": "draft",
    "createdAt": "2026-01-15T10:30:00Z"
  }
}
```

### Update

```
PUT /api/v1/sales_orders/:id
Content-Type: application/json

{
  "status": "confirmed"
}
```

### Delete

```
DELETE /api/v1/sales_orders/:id
```

For models with `softDelete: true`, this sets `deletedAt` instead of removing the row.

### Bulk Operations

```
POST /api/v1/sales_orders/bulk
Content-Type: application/json

{
  "records": [
    { "name": "SO-001", "customerId": "uuid-1" },
    { "name": "SO-002", "customerId": "uuid-2" }
  ]
}
```

### Server Actions

```
POST /api/v1/sales_orders/action/actionConfirm
Content-Type: application/json

{
  "ids": ["uuid-1", "uuid-2"],
  "params": {}
}
```

### Onchange

```
POST /api/v1/sales_orders/onchange
Content-Type: application/json

{
  "record": { "customerId": "uuid-1", "name": "SO-001" },
  "changes": { "customerId": "uuid-1" }
}
```

Response:

```json
{
  "success": true,
  "data": {
    "values": {
      "shippingStreet": "123 Main St",
      "shippingCity": "New York",
      "paymentTerms": "net30"
    }
  }
}
```

## Authentication

All API requests (except auth routes) require a Bearer token:

```
Authorization: Bearer <jwt-token>
```

The token is obtained via the auth endpoints:

```
POST /api/auth/login         # Login with email/password
POST /api/auth/setup-admin   # First-time admin setup
GET  /api/auth/me            # Get current user profile
POST /api/auth/logout        # Invalidate session
```

### Token Payload

The JWT token contains:

```typescript
{
  userId: string
  email: string
  companyId: string
  departmentId?: string
  branchId?: string
  groups: string[]
  permissions: string[]
}
```

## View Endpoints

Views are served via dedicated endpoints:

```
GET /api/views/:model/:type     # Get a view definition
```

Example:

```
GET /api/views/SalesOrder/list   → Returns the sales order list view
GET /api/views/SalesOrder/form   → Returns the sales order form view
```

The model name is flexible -- both PascalCase (`SalesOrder`) and table name (`sales_orders`) are accepted.

## Error Responses

All errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Field 'name' is required"
  }
}
```

Common error codes:

| Code | HTTP Status | Description |
| ---- | ----------- | ----------- |
| `VALIDATION_ERROR` | 400 | Invalid input data |
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `FORBIDDEN` | 403 | ACL or record rule denied |
| `NOT_FOUND` | 404 | Record or route not found |
| `INTERNAL_ERROR` | 500 | Server error |

## API Documentation

The server exposes auto-generated API documentation:

```
GET /api/docs    # Returns JSON with all registered endpoints
```

This endpoint lists all mounted models, their endpoints, and available actions.
