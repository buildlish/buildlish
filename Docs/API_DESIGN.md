# Tedred ERP - API Design Principles

## Core API Philosophy
**API-First, Type-Safe, Real-Time, and Developer-Friendly**

## API Architecture Patterns

### 1. Multi-Protocol Support
Every module can expose APIs through multiple protocols simultaneously:

```typescript
// Single module, multiple API styles
export const FinanceAPI = {
  rest: defineRESTAPI({...}),      // REST for simple CRUD
  graphql: defineGraphQL({...}),    // GraphQL for complex queries
  trpc: defineTRPC({...}),          // tRPC for type-safety
  grpc: defineGRPC({...}),          // gRPC for internal services
  websocket: defineWS({...})        // WebSocket for real-time
}
```

### 2. Type-Safe by Default

#### tRPC Implementation
```typescript
// Automatic type inference from backend to frontend
export const financeRouter = router({
  invoice: {
    create: protectedProcedure
      .input(z.object({
        customerId: z.string().uuid(),
        items: z.array(InvoiceItemSchema),
        dueDate: z.date()
      }))
      .output(InvoiceSchema)
      .mutation(async ({ input, ctx }) => {
        return createInvoice(input, ctx.user)
      }),

    list: publicProcedure
      .input(PaginationSchema)
      .query(async ({ input }) => {
        return getInvoices(input)
      })
  }
})

// Frontend usage with full type safety
const { data } = trpc.invoice.list.useQuery({ page: 1 })
```

#### GraphQL with Pothos
```typescript
// Type-safe GraphQL schema generation
export const InvoiceType = builder.objectType(Invoice, {
  name: 'Invoice',
  fields: (t) => ({
    id: t.exposeID('id'),
    customer: t.field({
      type: CustomerType,
      resolve: (invoice) => getCustomer(invoice.customerId)
    }),
    total: t.float({
      resolve: (invoice) => calculateTotal(invoice)
    }),
    status: t.exposeString('status')
  })
})
```

### 3. REST API Standards

#### Resource Naming
```typescript
// RESTful endpoints following best practices
const endpoints = {
  // Collection endpoints
  'GET    /api/v1/invoices': listInvoices,
  'POST   /api/v1/invoices': createInvoice,

  // Resource endpoints
  'GET    /api/v1/invoices/:id': getInvoice,
  'PUT    /api/v1/invoices/:id': updateInvoice,
  'PATCH  /api/v1/invoices/:id': partialUpdateInvoice,
  'DELETE /api/v1/invoices/:id': deleteInvoice,

  // Sub-resources
  'GET    /api/v1/invoices/:id/items': getInvoiceItems,
  'POST   /api/v1/invoices/:id/items': addInvoiceItem,

  // Actions
  'POST   /api/v1/invoices/:id/send': sendInvoice,
  'POST   /api/v1/invoices/:id/cancel': cancelInvoice
}
```

#### Response Format
```typescript
// Consistent response structure
interface APIResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
    details?: Record<string, any>
  }
  meta?: {
    pagination?: PaginationMeta
    rateLimit?: RateLimitMeta
    performance?: PerformanceMeta
  }
}
```

### 4. Real-Time APIs

#### WebSocket Events
```typescript
// Event-driven real-time updates
export const realtimeEvents = defineEvents({
  'invoice:created': z.object({ invoice: InvoiceSchema }),
  'invoice:updated': z.object({
    invoice: InvoiceSchema,
    changes: z.array(ChangeSchema)
  }),
  'invoice:deleted': z.object({ id: z.string() }),
  'invoice:status_changed': z.object({
    id: z.string(),
    oldStatus: z.enum(InvoiceStatus),
    newStatus: z.enum(InvoiceStatus)
  })
})

// Client subscription
socket.on('invoice:updated', (data) => {
  updateLocalCache(data.invoice)
})
```

#### Server-Sent Events (SSE)
```typescript
// One-way real-time updates
export const sseEndpoints = {
  '/api/v1/notifications/stream': streamNotifications,
  '/api/v1/analytics/live': streamAnalytics,
  '/api/v1/logs/tail': streamLogs
}
```

## API Gateway & Routing

### Intelligent Routing
```typescript
// API Gateway configuration
export const gatewayConfig = {
  routes: [
    {
      path: '/api/v1/finance/*',
      service: 'finance-service',
      rateLimit: { requests: 100, window: '1m' },
      cache: { ttl: 60, vary: ['Authorization'] }
    },
    {
      path: '/api/v1/inventory/*',
      service: 'inventory-service',
      loadBalancing: 'round-robin'
    }
  ],

  middleware: [
    authentication(),
    rateLimit(),
    cors(),
    compression(),
    logging()
  ]
}
```

## Authentication & Authorization

### JWT + API Keys
```typescript
// Multiple authentication strategies
export const authStrategies = {
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: '1h',
    refresh: true
  },
  apiKey: {
    header: 'X-API-Key',
    queryParam: 'apikey'
  },
  oauth: {
    providers: ['google', 'github', 'azure']
  },
  passkey: {
    rpId: 'tedred-erp.com',
    rpName: 'Tedred ERP'
  }
}
```

### Permission-Based Access
```typescript
// Fine-grained permissions
export const permissions = definePermissions({
  'invoice:read': 'Can view invoices',
  'invoice:create': 'Can create invoices',
  'invoice:update': 'Can update invoices',
  'invoice:delete': 'Can delete invoices',
  'invoice:approve': 'Can approve invoices',
  'invoice:export': 'Can export invoice data'
})

// API endpoint protection
router.post('/invoices',
  requireAuth(),
  requirePermission('invoice:create'),
  createInvoice
)
```

## Pagination & Filtering

### Cursor-Based Pagination
```typescript
// Efficient pagination for large datasets
interface CursorPagination {
  cursor?: string
  limit: number
  direction: 'forward' | 'backward'
}

// Response with cursor info
interface PaginatedResponse<T> {
  items: T[]
  nextCursor?: string
  prevCursor?: string
  hasMore: boolean
  totalCount?: number
}
```

### Advanced Filtering
```typescript
// Flexible filtering system
interface FilterQuery {
  // Field filters
  filters: {
    field: string
    operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'in' | 'nin' | 'contains' | 'regex'
    value: any
  }[]

  // Sorting
  sort: {
    field: string
    direction: 'asc' | 'desc'
  }[]

  // Field selection
  select?: string[]

  // Relationship loading
  include?: string[]

  // Full-text search
  search?: string
}

// Usage: GET /api/v1/invoices?filters[status]=pending&sort=-createdAt&include=customer,items
```

## Error Handling

### Structured Errors
```typescript
// Consistent error format
export class APIError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number,
    public details?: Record<string, any>
  ) {
    super(message)
  }
}

// Error types
export const ErrorTypes = {
  VALIDATION_ERROR: { code: 'E001', status: 400 },
  AUTHENTICATION_ERROR: { code: 'E002', status: 401 },
  AUTHORIZATION_ERROR: { code: 'E003', status: 403 },
  NOT_FOUND: { code: 'E004', status: 404 },
  CONFLICT: { code: 'E005', status: 409 },
  RATE_LIMIT: { code: 'E006', status: 429 },
  INTERNAL_ERROR: { code: 'E007', status: 500 }
}
```

### Validation Errors
```typescript
// Detailed validation feedback
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": {
      "fields": {
        "email": ["Invalid email format"],
        "amount": ["Must be a positive number"],
        "dueDate": ["Must be a future date"]
      }
    }
  }
}
```

## Rate Limiting & Throttling

### Tiered Rate Limits
```typescript
export const rateLimits = {
  anonymous: { requests: 10, window: '1m' },
  authenticated: { requests: 100, window: '1m' },
  premium: { requests: 1000, window: '1m' },
  enterprise: { requests: 10000, window: '1m' }
}

// Response headers
headers: {
  'X-RateLimit-Limit': '100',
  'X-RateLimit-Remaining': '95',
  'X-RateLimit-Reset': '1640995200'
}
```

## Caching Strategy

### Multi-Level Caching
```typescript
export const cacheConfig = {
  // Edge cache (CDN)
  edge: {
    public: { ttl: 3600 },
    private: { ttl: 300 }
  },

  // Application cache
  application: {
    redis: {
      ttl: 600,
      keyPrefix: 'api:cache:'
    }
  },

  // Database query cache
  database: {
    ttl: 60,
    invalidateOn: ['create', 'update', 'delete']
  }
}

// Cache headers
headers: {
  'Cache-Control': 'public, max-age=3600',
  'ETag': '"123456"',
  'Vary': 'Authorization'
}
```

## API Versioning

### URL Path Versioning
```typescript
// Version in URL path
/api/v1/invoices  // Current stable
/api/v2/invoices  // Next version
/api/beta/invoices // Beta features

// Deprecation headers
headers: {
  'Sunset': 'Sat, 31 Dec 2024 23:59:59 GMT',
  'Deprecation': 'true',
  'Link': '</api/v2/invoices>; rel="successor-version"'
}
```

## API Documentation

### OpenAPI/Swagger
```typescript
// Auto-generated from code
export const openAPISpec = {
  openapi: '3.1.0',
  info: {
    title: 'Tedred ERP API',
    version: '1.0.0',
    description: 'Modern modular ERP system API'
  },
  servers: [
    { url: 'https://api.tedred-erp.com/v1' }
  ],
  paths: generatePaths(routes),
  components: {
    schemas: generateSchemas(models),
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer' },
      apiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' }
    }
  }
}
```

### Interactive Documentation
```typescript
// Scalar/Swagger UI integration
app.get('/api/docs', scalar({
  spec: openAPISpec,
  theme: 'modern',
  customCss: customStyles
}))
```

## Webhooks

### Webhook Management
```typescript
export interface WebhookConfig {
  url: string
  events: string[]
  secret: string
  active: boolean
  retryPolicy: {
    maxAttempts: number
    backoffMultiplier: number
  }
}

// Webhook delivery
export async function deliverWebhook(webhook: WebhookConfig, event: Event) {
  const signature = createHmacSignature(event, webhook.secret)

  await fetch(webhook.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Signature': signature,
      'X-Webhook-Event': event.type,
      'X-Webhook-Timestamp': Date.now().toString()
    },
    body: JSON.stringify(event)
  })
}
```

## Testing & Mocking

### API Testing
```typescript
// Integration testing with Vitest
describe('Invoice API', () => {
  test('should create invoice', async () => {
    const response = await api.post('/invoices', {
      customerId: '123',
      items: [{ productId: '456', quantity: 2 }]
    })

    expect(response.status).toBe(201)
    expect(response.data).toMatchSchema(InvoiceSchema)
  })
})
```

### Mock Server
```typescript
// MSW for development mocking
export const handlers = [
  rest.get('/api/v1/invoices', (req, res, ctx) => {
    return res(ctx.json(mockInvoices))
  }),

  graphql.query('GetInvoice', (req, res, ctx) => {
    return res(ctx.data({ invoice: mockInvoice }))
  })
]
```

## Performance Optimization

### Query Optimization
```typescript
// DataLoader for N+1 prevention
const customerLoader = new DataLoader(async (ids) => {
  const customers = await db.customer.findMany({
    where: { id: { in: ids } }
  })
  return ids.map(id => customers.find(c => c.id === id))
})

// GraphQL resolver using loader
resolve: (invoice) => customerLoader.load(invoice.customerId)
```

### Response Compression
```typescript
// Automatic compression
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false
    return compression.filter(req, res)
  },
  level: 6
}))
```

## Monitoring & Analytics

### API Metrics
```typescript
export const metrics = {
  requestCount: new Counter('api_requests_total'),
  requestDuration: new Histogram('api_request_duration_seconds'),
  errorRate: new Counter('api_errors_total'),
  activeConnections: new Gauge('api_active_connections')
}

// Middleware to collect metrics
app.use((req, res, next) => {
  const start = Date.now()
  metrics.requestCount.inc({ method: req.method, path: req.path })

  res.on('finish', () => {
    const duration = Date.now() - start
    metrics.requestDuration.observe({ method: req.method }, duration / 1000)

    if (res.statusCode >= 400) {
      metrics.errorRate.inc({ method: req.method, status: res.statusCode })
    }
  })

  next()
})
```

## Security Best Practices

### Input Validation
```typescript
// Zod schemas for validation
const InvoiceInput = z.object({
  customerId: z.string().uuid(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().positive().max(1000),
    price: z.number().positive().max(1000000)
  })).min(1).max(100),
  notes: z.string().max(1000).optional()
})
```

### SQL Injection Prevention
```typescript
// Parameterized queries
const invoice = await db.query(
  'SELECT * FROM invoices WHERE id = $1 AND tenant_id = $2',
  [invoiceId, tenantId]
)
```

### XSS Protection
```typescript
// Content Security Policy
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"]
    }
  }
}))
```