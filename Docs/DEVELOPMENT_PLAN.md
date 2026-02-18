# Tedred ERP Development Plan & Coding Rules

## CODING RULES FOR AI ASSISTANT

### ABSOLUTE RULES - ALWAYS FOLLOW

1. **PRODUCTION-READY CODE ONLY**
   - NO test data, mock data, or sample data
   - NO example values or placeholder content
   - NO Lorem ipsum or dummy text
   - Real database schemas with proper constraints
   - Real API endpoints with actual business logic
   - Real authentication and authorization

2. **NO TEST FILES**
   - DO NOT create test files (*.test.ts, *.spec.ts)
   - DO NOT create mock files or fixtures
   - DO NOT create example files
   - Focus only on production implementation

3. **ENVIRONMENT CONFIGURATION**
   - Use environment variables for all configs
   - Never hardcode sensitive values
   - Always use process.env or config service
   - Create .env.example with empty values only

4. **ERROR HANDLING**
   - Always implement proper error handling
   - Use try-catch blocks for async operations
   - Return meaningful error messages
   - Log errors appropriately

5. **TYPE SAFETY**
   - Use TypeScript strict mode
   - No 'any' types unless absolutely necessary
   - Define interfaces for all data structures
   - Use Zod for runtime validation

6. **SECURITY FIRST**
   - Input validation on all endpoints
   - SQL injection prevention
   - XSS protection
   - CSRF tokens where needed
   - Rate limiting on all APIs

## PROJECT FOLDER STRUCTURE

```
tedred-erp/
├── apps/
│   ├── web/                      # Main web application
│   │   ├── src/
│   │   │   ├── app/              # App router (Next.js 14+)
│   │   │   │   ├── (auth)/       # Auth group routes
│   │   │   │   ├── (dashboard)/  # Dashboard routes
│   │   │   │   ├── api/          # API routes
│   │   │   │   └── layout.tsx    # Root layout
│   │   │   ├── components/       # React components
│   │   │   │   ├── ui/           # Base UI components
│   │   │   │   ├── forms/        # Form components
│   │   │   │   └── layouts/      # Layout components
│   │   │   ├── hooks/            # Custom React hooks
│   │   │   ├── lib/              # Utilities
│   │   │   └── styles/           # Global styles
│   │   └── package.json
│   │
│   ├── mobile/                    # React Native app
│   └── desktop/                   # Tauri desktop app
│
├── modules/                       # Business modules
│   ├── financial/
│   │   ├── src/
│   │   │   ├── models/           # Data models
│   │   │   ├── services/         # Business logic
│   │   │   ├── api/              # API endpoints
│   │   │   ├── views/            # UI components
│   │   │   ├── hooks/            # Event hooks
│   │   │   └── index.ts          # Module exports
│   │   ├── package.json
│   │   └── module.config.ts
│   │
│   ├── inventory/
│   ├── crm/
│   ├── hr/
│   ├── manufacturing/
│   └── supply-chain/
│
├── packages/                      # Shared packages
│   ├── core/
│   │   ├── src/
│   │   │   ├── auth/             # Auth utilities
│   │   │   ├── database/         # Database client
│   │   │   ├── cache/            # Cache client
│   │   │   ├── queue/            # Queue system
│   │   │   ├── events/           # Event bus
│   │   │   ├── logger/           # Logging
│   │   │   └── types/            # Shared types
│   │   └── package.json
│   │
│   ├── ui/                       # Shared UI components
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   └── styles/
│   │   └── package.json
│   │
│   ├── database/                 # Database schemas
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── package.json
│   │
│   └── config/                   # Configuration
│       ├── src/
│       │   ├── env.ts
│       │   └── constants.ts
│       └── package.json
│
├── services/                     # Microservices
│   ├── gateway/                  # API Gateway
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   ├── middleware/
│   │   │   └── index.ts
│   │   └── Dockerfile
│   │
│   ├── auth/                     # Auth service
│   ├── notification/             # Notification service
│   ├── workflow/                 # Workflow engine
│   └── analytics/                # Analytics service
│
├── infrastructure/               # Infrastructure as Code
│   ├── terraform/               # Terraform configs
│   ├── kubernetes/              # K8s manifests
│   └── docker/                  # Docker configs
│
├── scripts/                     # Build & deployment scripts
│   ├── build.ts
│   ├── deploy.ts
│   └── migrate.ts
│
├── .github/                     # GitHub Actions
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
│
├── turbo.json                   # Turborepo config
├── pnpm-workspace.yaml          # PNPM workspace
├── package.json                 # Root package
├── .env.example                 # Environment template
└── docker-compose.yml           # Local development

```

## DEVELOPMENT PHASES

### Phase 1: Foundation (Weeks 1-2)
**Goal: Core infrastructure and authentication**

1. **Setup Monorepo**
   - Initialize Turborepo with PNPM
   - Configure TypeScript paths
   - Setup build pipeline

2. **Core Package**
   - Database connection (Prisma)
   - Redis cache setup
   - Logger implementation
   - Event bus (NATS/Redis)

3. **Authentication Service**
   - JWT implementation
   - Session management
   - Role-based access control
   - Multi-tenant support

4. **API Gateway**
   - Route management
   - Rate limiting
   - Request validation
   - CORS configuration

### Phase 2: Core Modules (Weeks 3-6)
**Goal: Essential business modules**

1. **User Management Module**
   - User CRUD operations
   - Profile management
   - Permissions system
   - Audit logging

2. **Organization Module**
   - Company setup
   - Department management
   - Branch/location management
   - Hierarchy configuration

3. **Financial Module Foundation**
   - Chart of accounts
   - General ledger
   - Currency management
   - Fiscal periods

4. **Database Schema**
   - Complete schema design
   - Migrations setup
   - Indexes optimization
   - Constraints implementation

### Phase 3: Business Modules (Weeks 7-10)
**Goal: Core business functionality**

1. **Inventory Module**
   - Product management
   - Stock tracking
   - Warehouse management
   - Stock movements

2. **Sales Module**
   - Customer management
   - Quotations
   - Sales orders
   - Invoicing

3. **Purchase Module**
   - Vendor management
   - Purchase orders
   - Goods receipt
   - Vendor bills

4. **Accounting Integration**
   - Journal entries
   - Payment processing
   - Bank reconciliation
   - Financial reports

### Phase 4: Advanced Features (Weeks 11-14)
**Goal: Advanced functionality**

1. **CRM Module**
   - Lead management
   - Opportunity tracking
   - Customer interactions
   - Sales pipeline

2. **HR Module**
   - Employee records
   - Attendance tracking
   - Leave management
   - Payroll preparation

3. **Manufacturing Module**
   - Bill of materials
   - Work orders
   - Production planning
   - Quality control

4. **Reporting Engine**
   - Report builder
   - Dashboard creation
   - Data export
   - Scheduled reports

### Phase 5: Integration & Optimization (Weeks 15-16)
**Goal: System integration and performance**

1. **Third-party Integrations**
   - Payment gateways
   - Email providers
   - SMS services
   - Cloud storage

2. **Performance Optimization**
   - Database query optimization
   - Caching strategy
   - CDN setup
   - Load testing

3. **Security Hardening**
   - Security audit
   - Penetration testing fixes
   - Compliance checks
   - Data encryption

4. **Deployment Setup**
   - CI/CD pipeline
   - Kubernetes deployment
   - Monitoring setup
   - Backup strategy

## CODING PATTERNS TO FOLLOW

### API Pattern
```typescript
// Always use this pattern for APIs
export async function createInvoice(
  input: CreateInvoiceInput
): Promise<Invoice> {
  // Validation
  const validated = createInvoiceSchema.parse(input)

  // Authorization
  await authorize('invoice.create')

  // Business logic
  const invoice = await db.invoice.create({
    data: validated
  })

  // Audit log
  await auditLog('invoice.created', invoice)

  // Event emission
  await eventBus.emit('invoice.created', invoice)

  return invoice
}
```

### Service Pattern
```typescript
// Always use dependency injection
export class InvoiceService {
  constructor(
    private db: DatabaseClient,
    private cache: CacheClient,
    private events: EventBus
  ) {}

  async create(input: CreateInvoiceInput): Promise<Invoice> {
    // Implementation
  }
}
```

### Module Pattern
```typescript
// Every module must export this structure
export const FinancialModule: ERPModule = {
  id: '@tedred/financial',
  name: 'Financial Management',
  version: '1.0.0',
  models: [...],
  services: [...],
  apis: [...],
  views: [...],
  hooks: [...],
  permissions: [...]
}
```

## DATABASE DESIGN PRINCIPLES

1. **Multi-tenancy**
   - Every table has tenant_id
   - Row-level security
   - Tenant isolation

2. **Audit Fields**
   - created_at, created_by
   - updated_at, updated_by
   - deleted_at (soft delete)

3. **Normalization**
   - Proper foreign keys
   - No data duplication
   - Referential integrity

4. **Performance**
   - Appropriate indexes
   - Partitioning for large tables
   - Query optimization

## API DESIGN STANDARDS

1. **RESTful Endpoints**
   ```
   GET    /api/v1/resources      - List
   GET    /api/v1/resources/:id  - Get
   POST   /api/v1/resources      - Create
   PUT    /api/v1/resources/:id  - Update
   DELETE /api/v1/resources/:id  - Delete
   ```

2. **Response Format**
   ```typescript
   {
     success: boolean
     data?: T
     error?: Error
     meta?: Meta
   }
   ```

3. **Status Codes**
   - 200: Success
   - 201: Created
   - 400: Bad Request
   - 401: Unauthorized
   - 403: Forbidden
   - 404: Not Found
   - 500: Server Error

## SECURITY CHECKLIST

- [ ] Input validation on all endpoints
- [ ] SQL injection prevention
- [ ] XSS protection headers
- [ ] CSRF token implementation
- [ ] Rate limiting configured
- [ ] Authentication required
- [ ] Authorization checks
- [ ] Sensitive data encryption
- [ ] Audit logging enabled
- [ ] Error messages sanitized

## PERFORMANCE TARGETS

- API Response: < 200ms p95
- Page Load: < 2 seconds
- Database Query: < 100ms
- Cache Hit Rate: > 90%
- Uptime: 99.9%

## TECHNOLOGY DECISIONS

### Primary Stack
- **Runtime**: Bun/Node.js 20+
- **Framework**: Hono for APIs, Next.js 14 for web
- **Database**: PostgreSQL 15+
- **ORM**: Prisma 5+
- **Cache**: Redis/KeyDB
- **Queue**: BullMQ
- **Search**: Meilisearch

### Frontend Stack
- **Framework**: React 18+
- **State**: Zustand
- **Forms**: React Hook Form + Zod
- **UI**: Shadcn/ui
- **Tables**: TanStack Table
- **Charts**: Recharts

### DevOps Stack
- **Container**: Docker
- **Orchestration**: Kubernetes
- **CI/CD**: GitHub Actions
- **Monitoring**: Prometheus + Grafana
- **Logging**: Loki
- **Tracing**: Jaeger

## DEVELOPMENT WORKFLOW

1. **Branch Strategy**
   - main: production
   - develop: staging
   - feature/*: new features
   - hotfix/*: urgent fixes

2. **Commit Convention**
   - feat: new feature
   - fix: bug fix
   - docs: documentation
   - refactor: code refactoring
   - perf: performance improvement

3. **Code Review**
   - All PRs require review
   - Automated testing must pass
   - No direct commits to main

## SUCCESS METRICS

1. **Technical**
   - 0 critical bugs
   - < 1% error rate
   - > 95% uptime
   - < 200ms response time

2. **Business**
   - Complete module delivery
   - API documentation complete
   - Security audit passed
   - Performance targets met