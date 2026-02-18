# Foundation Implementation Plan

## Implementation Order & Dependencies

### Phase 1: Core Infrastructure (Day 1-2)

#### 1.1 Monorepo Setup
**Files to Create:**
- `/package.json` - Root package configuration
- `/pnpm-workspace.yaml` - PNPM workspace config
- `/turbo.json` - Turborepo configuration
- `/.env.example` - Environment variables template
- `/tsconfig.base.json` - Base TypeScript config
- `/.gitignore` - Git ignore rules

**Commands to Execute:**
```bash
pnpm init
pnpm add -D turbo typescript @types/node
pnpm add -D @swc/core @swc/cli
pnpm add -D prettier eslint @typescript-eslint/parser
```

#### 1.2 Core Package
**Location:** `/packages/core`

**Files to Create:**
- `/packages/core/package.json`
- `/packages/core/tsconfig.json`
- `/packages/core/src/index.ts`
- `/packages/core/src/database/client.ts` - Prisma client wrapper
- `/packages/core/src/database/connection.ts` - Connection management
- `/packages/core/src/cache/redis.ts` - Redis/KeyDB client
- `/packages/core/src/cache/memory.ts` - In-memory cache
- `/packages/core/src/queue/queue.ts` - BullMQ setup
- `/packages/core/src/events/event-bus.ts` - Event system
- `/packages/core/src/logger/logger.ts` - Winston logger
- `/packages/core/src/config/env.ts` - Environment config
- `/packages/core/src/types/index.ts` - Shared TypeScript types

**Dependencies:**
```bash
cd packages/core
pnpm add prisma @prisma/client
pnpm add ioredis bullmq
pnpm add winston
pnpm add zod dotenv
```

#### 1.3 Database Package
**Location:** `/packages/database`

**Files to Create:**
- `/packages/database/package.json`
- `/packages/database/prisma/schema.prisma` - Database schema
- `/packages/database/src/index.ts` - Exports
- `/packages/database/src/migrations/index.ts` - Migration runner
- `/packages/database/src/seed.ts` - Database seeder

**Schema Structure:**
- Multi-tenant support (tenant_id on all tables)
- Audit fields (created_at, updated_at, created_by, updated_by)
- Soft delete support (deleted_at)
- Proper indexes and constraints

### Phase 2: UI Foundation (Day 3-4)

#### 2.1 UI Core Package
**Location:** `/packages/ui-core`

**Files to Create:**
- `/packages/ui-core/package.json`
- `/packages/ui-core/tsconfig.json`
- `/packages/ui-core/src/index.ts`
- `/packages/ui-core/src/inheritance/BaseComponent.ts` - Base component class
- `/packages/ui-core/src/inheritance/InheritanceChain.ts` - Inheritance system
- `/packages/ui-core/src/inheritance/OverrideManager.ts` - Override management
- `/packages/ui-core/src/registry/ComponentRegistry.ts` - Component registry
- `/packages/ui-core/src/registry/ModuleRegistry.ts` - Module registry
- `/packages/ui-core/src/primitives/index.ts` - Base UI elements
- `/packages/ui-core/src/theme/base.ts` - Base theme
- `/packages/ui-core/src/hooks/useOverride.ts` - Override hook
- `/packages/ui-core/src/hooks/useModule.ts` - Module hook
- `/packages/ui-core/src/types/index.ts` - UI types

**Dependencies:**
```bash
cd packages/ui-core
pnpm add react react-dom
pnpm add @types/react @types/react-dom
pnpm add clsx tailwind-merge
```

#### 2.2 UI Components Package
**Location:** `/packages/ui-components`

**Files to Create:**
- `/packages/ui-components/package.json`
- `/packages/ui-components/src/index.ts`
- `/packages/ui-components/src/forms/Input.tsx` - Input component
- `/packages/ui-components/src/forms/Select.tsx` - Select component
- `/packages/ui-components/src/forms/Form.tsx` - Form wrapper
- `/packages/ui-components/src/feedback/Alert.tsx` - Alert component
- `/packages/ui-components/src/feedback/Modal.tsx` - Modal component
- `/packages/ui-components/src/navigation/Menu.tsx` - Menu component
- `/packages/ui-components/src/data/Table.tsx` - Table component
- `/packages/ui-components/src/data/Card.tsx` - Card component
- `/packages/ui-components/src/layout/Layout.tsx` - Layout component

**Dependencies:**
```bash
cd packages/ui-components
pnpm add @radix-ui/react-dialog
pnpm add @radix-ui/react-select
pnpm add @radix-ui/react-dropdown-menu
pnpm add @tanstack/react-table
pnpm add react-hook-form zod @hookform/resolvers
```

### Phase 3: Authentication System (Day 5-6)

#### 3.1 Auth Service
**Location:** `/services/auth`

**Files to Create:**
- `/services/auth/package.json`
- `/services/auth/src/index.ts` - Main server
- `/services/auth/src/server.ts` - Hono server setup
- `/services/auth/src/routes/auth.ts` - Auth routes
- `/services/auth/src/routes/user.ts` - User management
- `/services/auth/src/middleware/auth.ts` - Auth middleware
- `/services/auth/src/services/jwt.ts` - JWT service
- `/services/auth/src/services/session.ts` - Session management
- `/services/auth/src/services/password.ts` - Password hashing
- `/services/auth/src/services/rbac.ts` - Role-based access
- `/services/auth/src/types/index.ts` - Auth types
- `/services/auth/Dockerfile` - Docker configuration

**Dependencies:**
```bash
cd services/auth
pnpm add hono @hono/node-server
pnpm add jose bcryptjs
pnpm add @lucia-auth/adapter-prisma lucia
pnpm add speakeasy qrcode
```

#### 3.2 Auth Package (Shared)
**Location:** `/packages/auth`

**Files to Create:**
- `/packages/auth/package.json`
- `/packages/auth/src/index.ts`
- `/packages/auth/src/client.ts` - Auth client
- `/packages/auth/src/hooks/useAuth.ts` - Auth hook
- `/packages/auth/src/providers/AuthProvider.tsx` - React provider
- `/packages/auth/src/guards/ProtectedRoute.tsx` - Route guard
- `/packages/auth/src/types/index.ts` - Auth types

### Phase 4: API Gateway (Day 7)

#### 4.1 Gateway Service
**Location:** `/services/gateway`

**Files to Create:**
- `/services/gateway/package.json`
- `/services/gateway/src/index.ts` - Main gateway
- `/services/gateway/src/server.ts` - Server setup
- `/services/gateway/src/routes/index.ts` - Route aggregator
- `/services/gateway/src/middleware/cors.ts` - CORS middleware
- `/services/gateway/src/middleware/rateLimit.ts` - Rate limiting
- `/services/gateway/src/middleware/auth.ts` - Auth verification
- `/services/gateway/src/middleware/logging.ts` - Request logging
- `/services/gateway/src/middleware/error.ts` - Error handling
- `/services/gateway/src/proxy/service.ts` - Service proxy
- `/services/gateway/Dockerfile`

**Dependencies:**
```bash
cd services/gateway
pnpm add hono @hono/node-server
pnpm add http-proxy-middleware
pnpm add rate-limiter-flexible
pnpm add helmet compression
```

### Phase 5: Web Application (Day 8-9)

#### 5.1 Main Web App
**Location:** `/apps/web`

**Files to Create:**
- `/apps/web/package.json`
- `/apps/web/next.config.js` - Next.js config
- `/apps/web/tailwind.config.js` - Tailwind setup
- `/apps/web/src/app/layout.tsx` - Root layout
- `/apps/web/src/app/page.tsx` - Home page
- `/apps/web/src/app/(auth)/login/page.tsx` - Login page
- `/apps/web/src/app/(auth)/register/page.tsx` - Register page
- `/apps/web/src/app/(dashboard)/dashboard/page.tsx` - Dashboard
- `/apps/web/src/app/api/[...path]/route.ts` - API proxy
- `/apps/web/src/components/layouts/DashboardLayout.tsx`
- `/apps/web/src/components/layouts/AuthLayout.tsx`
- `/apps/web/src/lib/api.ts` - API client
- `/apps/web/src/lib/modules.ts` - Module loader
- `/apps/web/src/providers/index.tsx` - App providers

**Dependencies:**
```bash
cd apps/web
pnpm add next react react-dom
pnpm add @tanstack/react-query
pnpm add zustand immer
pnpm add tailwindcss @tailwindcss/forms
pnpm add @radix-ui/themes
```

### Phase 6: First Business Module (Day 10)

#### 6.1 Organization Module
**Location:** `/modules/organization`

**Files to Create:**
- `/modules/organization/package.json`
- `/modules/organization/src/index.ts` - Module exports
- `/modules/organization/src/models/company.ts` - Company model
- `/modules/organization/src/models/department.ts` - Department model
- `/modules/organization/src/models/branch.ts` - Branch model
- `/modules/organization/src/services/company.service.ts`
- `/modules/organization/src/api/routes.ts` - API routes
- `/modules/organization/src/views/CompanyForm.tsx`
- `/modules/organization/src/views/DepartmentList.tsx`
- `/modules/organization/src/hooks/useCompany.ts`
- `/modules/organization/module.config.ts` - Module config

## Implementation Rules

### Database Schema Rules
1. Every table MUST have:
   - `id` (UUID primary key)
   - `tenant_id` (UUID, foreign key)
   - `created_at` (timestamp)
   - `updated_at` (timestamp)
   - `created_by` (UUID, foreign key to users)
   - `updated_by` (UUID, foreign key to users)
   - `deleted_at` (nullable timestamp for soft delete)

2. Use proper constraints:
   - Foreign keys with CASCADE/RESTRICT
   - UNIQUE constraints where needed
   - CHECK constraints for validations
   - Indexes on foreign keys and commonly queried fields

### API Implementation Rules
1. Every endpoint MUST:
   - Validate input with Zod
   - Check authentication
   - Check authorization (permissions)
   - Log the action
   - Handle errors properly
   - Return consistent response format

2. Response format:
```typescript
{
  success: boolean,
  data?: T,
  error?: { code: string, message: string },
  meta?: { pagination?, performance? }
}
```

### Component Implementation Rules
1. Every component MUST:
   - Extend BaseUIComponent
   - Define slots for customization
   - Support style overrides
   - Have proper TypeScript types
   - Handle loading and error states

2. Use composition pattern:
```typescript
export class ComponentName extends BaseUIComponent {
  static meta = {
    id: 'component-name',
    version: '1.0.0',
    slots: { ... }
  }
}
```

### Service Implementation Rules
1. Use dependency injection
2. Return proper types (no any)
3. Handle all errors
4. Use transactions for multi-step operations
5. Emit events for important actions

### Security Rules
1. Never expose sensitive data
2. Always validate input
3. Use parameterized queries
4. Implement rate limiting
5. Log security events
6. Use environment variables for secrets

## File Naming Conventions
- Components: PascalCase (UserProfile.tsx)
- Services: camelCase with .service (user.service.ts)
- Models: camelCase with .model (user.model.ts)
- Routes: kebab-case (user-routes.ts)
- Types: camelCase with .types (user.types.ts)
- Constants: UPPER_SNAKE_CASE in constants.ts

## Git Commit Convention
```
feat: Add user authentication
fix: Resolve database connection issue
docs: Update API documentation
refactor: Improve query performance
style: Format code with prettier
test: Add integration tests
chore: Update dependencies
```

## Environment Variables Structure
```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/tedred_erp
DATABASE_POOL_SIZE=20

# Redis
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# Auth
JWT_SECRET=
JWT_EXPIRES_IN=1d
SESSION_SECRET=

# Services
AUTH_SERVICE_URL=http://localhost:3001
GATEWAY_URL=http://localhost:3000

# Features
ENABLE_MULTI_TENANT=true
ENABLE_AUDIT_LOG=true

# External Services
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
```

## Success Criteria
1. All services start without errors
2. Database migrations run successfully
3. Authentication flow works end-to-end
4. UI inheritance system functional
5. Module loading works dynamically
6. API gateway routes requests correctly
7. No TypeScript errors
8. No security vulnerabilities

## Next Steps After Foundation
1. Add more business modules
2. Implement workflow engine
3. Add notification service
4. Create reporting engine
5. Setup monitoring and logging
6. Add third-party integrations
7. Implement backup strategy
8. Setup CI/CD pipeline