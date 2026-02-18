# Architecture Overview

Tedred ERP is built with a **modern, modular architecture** designed for scalability, maintainability, and developer experience. Every component is designed to be modular, extensible, and independently deployable.

## 🏗️ Core Principles

### 1. **Everything is Modular**
- Core components are modules
- UI views are modules
- Business logic is modules
- Even the ORM is modular and extensible

### 2. **Dynamic Loading**
- Modules can be loaded at runtime
- Addons from any filesystem path
- Hot module replacement in development
- Zero-downtime deployments

### 3. **Developer Experience First**
- TypeScript everywhere for type safety
- Decorator-based model definitions
- Auto-generated database schemas
- Comprehensive API documentation

### 4. **Modern Tech Stack**
- Node.js with TypeScript
- React for dynamic UIs
- PostgreSQL for robust data storage
- Redis for high-performance caching

## 📐 System Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[Web Application]
        MOBILE[Mobile App]
        API_CLIENT[API Clients]
    end

    subgraph "Gateway Layer"
        GATEWAY[API Gateway]
        AUTH[Authentication]
        RATE[Rate Limiting]
    end

    subgraph "Application Layer"
        MAIN[Main Application]
        BASE[Base Module]
        WEB_MODULE[Web Module]
        ADDONS[Custom Addons]
    end

    subgraph "Core Services"
        ORM[Custom ORM]
        CACHE[Redis Cache]
        QUEUE[Job Queue]
        EVENTS[Event Bus]
    end

    subgraph "Data Layer"
        POSTGRES[(PostgreSQL)]
        REDIS[(Redis)]
        MINIO[(MinIO/S3)]
    end

    WEB --> GATEWAY
    MOBILE --> GATEWAY
    API_CLIENT --> GATEWAY

    GATEWAY --> MAIN
    MAIN --> BASE
    MAIN --> WEB_MODULE
    MAIN --> ADDONS

    BASE --> ORM
    WEB_MODULE --> ORM
    ADDONS --> ORM

    ORM --> POSTGRES
    CACHE --> REDIS
    QUEUE --> REDIS
    EVENTS --> REDIS

    MAIN --> MINIO
```

## 🔧 Core Components

### Main Application (`apps/main`)
The central orchestrator that:
- Initializes all core services
- Loads and manages modules
- Handles HTTP requests and routing
- Manages addon lifecycle

### Core Package (`packages/core`)
Foundational services including:
- **Database**: PostgreSQL connection and query builder
- **ORM**: Custom ORM with 40+ field types and auto-table generation
- **Cache**: Redis-based multi-layer caching
- **Auth**: JWT and session-based authentication
- **Events**: EventBus for decoupled communication
- **Queue**: BullMQ for background job processing
- **Storage**: S3-compatible file storage
- **Validation**: Schema-based validation system

### Base Module (`modules/base`)
Core business entities:
- **Company**: Multi-company support
- **User**: User management and authentication
- **Menu**: Dynamic navigation system
- **Action**: UI actions and workflows
- **Role/Permission**: Fine-grained access control
- **Currency, Language**: Internationalization

### Web Module (`modules/web`)
UI framework providing:
- **Multiple View Types**: List, Form, Kanban, Calendar, Gantt, etc.
- **React Components**: Reusable UI components
- **API Endpoints**: RESTful APIs for all operations
- **Real-time Updates**: WebSocket support

## 🧩 Module System

### Module Structure
Every module follows a consistent structure:

```
module-name/
├── package.json          # Module metadata
├── src/
│   ├── index.ts         # Module entry point
│   ├── models/          # Data models
│   ├── views/           # UI components
│   ├── controllers/     # API endpoints
│   └── services/        # Business logic
├── assets/              # Static assets
└── README.md           # Module documentation
```

### Module Registration
Modules are automatically discovered and loaded:

```typescript
// Module automatically registers models
@Model({
  tableName: 'companies',
  timestamps: true,
  softDelete: true
})
export class Company extends BaseModel {
  static schema = {
    name: FieldTypes.VARCHAR(255),
    email: FieldTypes.EMAIL,
    // ... more fields
  };
}
```

## 🔌 Addon System

### Dynamic Addon Loading
Addons can be loaded from any path specified in `ADDONS_PATH`:

```typescript
// Addon manifest.json
{
  "name": "my-addon",
  "version": "1.0.0",
  "models": ["models/CustomModel.js"],
  "views": ["views/CustomView.js"],
  "routes": ["routes/api.js"]
}
```

### Addon Management API
- `GET /api/addons` - List all addons
- `POST /api/addons/:name/enable` - Enable addon
- `POST /api/addons/:name/disable` - Disable addon
- `POST /api/addons/reload` - Reload all addons

## 💾 Data Architecture

### Custom ORM
Built-in ORM with advanced features:
- **40+ Field Types**: All PostgreSQL data types supported
- **Auto-Table Generation**: Tables created from model definitions
- **Multi-tenancy**: Row-level isolation
- **Soft Deletes**: Logical deletion with timestamps
- **Audit Trails**: Complete change history
- **Relationships**: One-to-One, One-to-Many, Many-to-Many

### Field Types
Extensive field type support:

```typescript
static schema = {
  // Basic types
  name: FieldTypes.VARCHAR(255),
  email: FieldTypes.EMAIL,
  phone: FieldTypes.PHONE,
  url: FieldTypes.URL,

  // Numeric types
  amount: FieldTypes.DECIMAL(10, 2),
  quantity: FieldTypes.INTEGER,
  percentage: FieldTypes.FLOAT,

  // Date/Time types
  created_at: FieldTypes.TIMESTAMP,
  birthdate: FieldTypes.DATE,
  meeting_time: FieldTypes.TIME,

  // Complex types
  metadata: FieldTypes.JSONB,
  tags: FieldTypes.TEXT_ARRAY,
  coordinates: FieldTypes.POINT,
  search_vector: FieldTypes.TSVECTOR,

  // File types
  avatar: FieldTypes.IMAGE,
  document: FieldTypes.FILE,

  // Computed fields
  full_name: {
    type: FieldTypes.VARCHAR(500),
    compute: function() {
      return `${this.first_name} ${this.last_name}`;
    }
  }
};
```

## 🎨 UI Architecture

### View Inheritance System
Views can be extended and customized:

```typescript
// Base ListView
export const UserListView = {
  model: 'User',
  fields: ['name', 'email', 'active'],
  filters: ['active', 'company'],
  actions: ['create', 'edit', 'delete']
};

// Extended view
export const ExtendedUserListView = {
  ...UserListView,
  fields: [...UserListView.fields, 'phone', 'department'],
  actions: [...UserListView.actions, 'export']
};
```

### Multiple View Types
Rich set of view types for different use cases:
- **ListView**: Tables with sorting, filtering, pagination
- **FormView**: Create/edit forms with validation
- **KanbanView**: Card-based workflow visualization
- **CalendarView**: Date-based event display
- **GanttView**: Project timeline visualization
- **PivotView**: Data analysis and reporting
- **GraphView**: Charts and data visualization
- **MapView**: Geographic data display

## 🚀 Performance & Scalability

### Caching Strategy
Multi-tier caching for optimal performance:
- **Memory Cache**: Hot data in application memory
- **Redis Cache**: Distributed caching across instances
- **Database Cache**: PostgreSQL query result caching
- **CDN Cache**: Static asset delivery

### Event-Driven Architecture
Decoupled communication via events:

```typescript
// Emit events
EventBus.emit('user.created', { userId, userData });

// Listen for events
EventBus.on('user.created', async (data) => {
  await sendWelcomeEmail(data.userId);
  await createUserProfile(data.userData);
});
```

### Queue System
Background job processing:

```typescript
// Queue jobs
await QueueService.add('email.send', {
  to: user.email,
  template: 'welcome',
  data: { userName: user.name }
});

// Process jobs
QueueService.process('email.send', async (job) => {
  const { to, template, data } = job.data;
  await emailService.send(to, template, data);
});
```

## 🔒 Security Architecture

### Authentication & Authorization
- **JWT Tokens**: Stateless authentication
- **Session Support**: For web applications
- **Role-Based Access**: Fine-grained permissions
- **API Keys**: For service-to-service communication

### Data Security
- **Encryption at Rest**: Sensitive data encryption
- **Encryption in Transit**: TLS for all communications
- **Input Validation**: Schema-based validation
- **SQL Injection Protection**: Parameterized queries

## 🐳 Deployment Architecture

### Containerization
Full Docker support with:
- Multi-stage builds for optimization
- Development and production images
- Docker Compose for local development
- Kubernetes manifests for production

### Environment Support
- **Development**: Hot reloading, debug tools
- **Staging**: Production-like environment for testing
- **Production**: Optimized for performance and security

## 📊 Monitoring & Observability

### Application Monitoring
- Health check endpoints
- Prometheus metrics
- Structured logging
- Error tracking and alerting

### Performance Monitoring
- Request/response times
- Database query performance
- Cache hit/miss ratios
- Memory and CPU usage

---

This architecture ensures that Tedred ERP can scale from small businesses to enterprise deployments while maintaining developer productivity and system reliability.