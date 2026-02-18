# Running Edge Computing Locally

## Overview
Edge computing environments can be fully simulated locally for development, allowing you to build and test edge-first applications without deployment.

## Local Edge Runtime Options

### 1. Cloudflare Workers (Wrangler)
**Best for: Full Cloudflare Workers compatibility**

```bash
# Install Wrangler CLI
npm install -g wrangler

# Create a new worker project
wrangler init my-edge-service

# Run locally
wrangler dev

# Access at http://localhost:8787
```

**Features:**
- Full Workers API compatibility
- KV, Durable Objects, R2 storage emulation
- D1 SQLite database locally
- WebSockets support
- Cron triggers simulation

### 2. Vercel Edge Runtime
**Best for: Next.js and Vercel compatibility**

```bash
# Install Vercel CLI
npm install -g vercel

# In your project
npm install @vercel/edge

# Create edge function
// api/edge-function.ts
export const config = {
  runtime: 'edge'
}

export default function handler(req: Request) {
  return new Response('Hello from Edge!')
}

# Run locally
vercel dev
# Access at http://localhost:3000
```

### 3. Deno (Native Edge Runtime)
**Best for: Standards-compliant edge runtime**

```bash
# Install Deno
curl -fsSL https://deno.land/install.sh | sh

# Create edge server
// server.ts
Deno.serve({ port: 8000 }, (req) => {
  return new Response("Hello from Deno Edge!")
})

# Run locally
deno run --allow-net server.ts
```

### 4. Miniflare (Cloudflare Workers Simulator)
**Best for: Testing Cloudflare Workers with all features**

```bash
# Install Miniflare
npm install -g miniflare

# Run your worker
miniflare worker.js --watch --debug

# With KV, Durable Objects, etc.
miniflare worker.js --kv NAMESPACE --do OBJECT=ObjectClass
```

### 5. workerd (Cloudflare's Open Source Runtime)
**Best for: Production-identical local environment**

```bash
# Install workerd
npm install -g workerd

# Create config
// workerd.capnp
using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [(
    name = "main",
    worker = .mainWorker
  )],
)

# Run locally
workerd serve workerd.capnp
```

## Local Edge Development Setup for Tedred ERP

### Project Structure
```
/tedred-erp
  /edge-functions
    /auth         # Edge authentication
    /api-gateway  # Edge API routing
    /cache        # Edge caching logic
    /transform    # Edge data transformation
  /local-edge
    /kv-store     # Local KV simulation
    /config       # Edge config
```

### Development Workflow

#### 1. Hono + Bun for Edge-like Experience
```typescript
// server.ts
import { Hono } from 'hono'
import { serve } from 'bun'

const app = new Hono()

// Edge-like routing
app.get('/api/:service/*', async (c) => {
  // Simulate edge routing
  const service = c.req.param('service')
  return c.json({ edge: true, service })
})

// Run with Bun (edge-like performance)
serve({
  fetch: app.fetch,
  port: 3000
})

// Start: bun run server.ts
```

#### 2. Local KV Store Simulation
```typescript
// local-kv.ts
class LocalKV {
  private store = new Map()

  async get(key: string) {
    return this.store.get(key)
  }

  async put(key: string, value: any, options?: any) {
    this.store.set(key, value)
  }

  async delete(key: string) {
    this.store.delete(key)
  }
}

// Use in development
const KV = process.env.NODE_ENV === 'production'
  ? globalThis.KV  // Real Cloudflare KV
  : new LocalKV()  // Local simulation
```

#### 3. Local Edge Database (D1 Simulation)
```typescript
// Use SQLite locally
import Database from 'better-sqlite3'

const db = process.env.NODE_ENV === 'production'
  ? globalThis.D1  // Real D1 in production
  : new Database('local.db')  // SQLite locally
```

#### 4. Environment Variables
```bash
# .env.local
EDGE_ENV=local
KV_NAMESPACE=local-kv
DATABASE_URL=file:./local.db
REDIS_URL=redis://localhost:6379
```

### Docker-Based Edge Simulation

```yaml
# docker-compose.yml
version: '3.8'

services:
  edge-runtime:
    image: denoland/deno:latest
    ports:
      - "8000:8000"
    volumes:
      - ./edge-functions:/app
    command: run --allow-all /app/server.ts

  local-kv:
    image: redis:alpine
    ports:
      - "6379:6379"

  local-db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: tedred_edge
      POSTGRES_PASSWORD: local
    ports:
      - "5432:5432"

  minio:
    image: minio/minio
    ports:
      - "9000:9000"
      - "9001:9001"
    command: server /data --console-address ":9001"
```

### Testing Edge Functions Locally

```typescript
// test-edge.ts
import { describe, test, expect } from 'vitest'

describe('Edge Functions', () => {
  test('should handle requests at edge', async () => {
    const response = await fetch('http://localhost:8787/api/test')
    expect(response.status).toBe(200)

    // Test edge-specific features
    const headers = response.headers
    expect(headers.get('cf-ray')).toBeDefined()
  })

  test('should use KV store', async () => {
    await KV.put('test-key', 'test-value')
    const value = await KV.get('test-key')
    expect(value).toBe('test-value')
  })
})
```

### Performance Testing

```bash
# Install autocannon for load testing
npm install -g autocannon

# Test edge performance locally
autocannon -c 100 -d 10 http://localhost:8787/api/test
```

### Development Tools

#### 1. Edge Inspector
```bash
# Cloudflare Workers
wrangler dev --local --inspect

# Chrome DevTools at chrome://inspect
```

#### 2. Local Telemetry
```typescript
// Monitor edge performance locally
const telemetry = {
  requestCount: 0,
  avgResponseTime: 0,

  track(duration: number) {
    this.requestCount++
    this.avgResponseTime =
      (this.avgResponseTime * (this.requestCount - 1) + duration) /
      this.requestCount
  }
}
```

### Deployment from Local to Edge

```bash
# Deploy to Cloudflare Workers
wrangler publish

# Deploy to Vercel Edge
vercel --prod

# Deploy to Deno Deploy
deployctl deploy --project=tedred-erp server.ts
```

## Benefits of Local Edge Development

1. **Fast Iteration**: No deployment needed for testing
2. **Cost Savings**: No cloud costs during development
3. **Offline Development**: Work without internet
4. **Debugging**: Full debugging capabilities locally
5. **Performance Testing**: Test limits locally

## Common Edge Patterns for ERP

### 1. Authentication at Edge
```typescript
// Edge auth middleware
async function authenticate(request: Request) {
  const token = request.headers.get('Authorization')

  // Verify JWT at edge (no database call)
  const payload = await verifyJWT(token)

  // Cache user session in KV
  const session = await KV.get(`session:${payload.userId}`)

  return session ? payload : null
}
```

### 2. API Rate Limiting at Edge
```typescript
// Edge rate limiter
async function rateLimit(request: Request) {
  const ip = request.headers.get('CF-Connecting-IP')
  const key = `rate:${ip}`

  const count = await KV.get(key) || 0
  if (count > 100) {
    return new Response('Rate limited', { status: 429 })
  }

  await KV.put(key, count + 1, { expirationTtl: 60 })
}
```

### 3. Geographic Routing
```typescript
// Route based on user location
async function geoRoute(request: Request) {
  const country = request.cf?.country

  const servers = {
    'US': 'us-east.tedred.com',
    'EU': 'eu-west.tedred.com',
    'ASIA': 'asia.tedred.com'
  }

  return fetch(`https://${servers[country]}/api`)
}
```

## Monitoring & Debugging

### Local Metrics Dashboard
```typescript
// Simple metrics server
import { serve } from 'bun'

const metrics = {
  requests: 0,
  errors: 0,
  latency: []
}

serve({
  port: 9090,
  fetch(req) {
    if (req.url.endsWith('/metrics')) {
      return new Response(JSON.stringify(metrics, null, 2))
    }
  }
})
```

### Edge Logs
```typescript
// Structured logging
const logger = {
  info: (msg: string, data?: any) => {
    console.log(JSON.stringify({
      level: 'info',
      message: msg,
      timestamp: new Date().toISOString(),
      ...data
    }))
  }
}
```

## Best Practices

1. **Use Web Standards**: Stick to Fetch API, Web Streams
2. **Minimize Dependencies**: Edge has size limits
3. **Cache Aggressively**: Use KV/Cache API
4. **Handle Cold Starts**: Optimize initialization
5. **Test Limits**: Memory, CPU, execution time