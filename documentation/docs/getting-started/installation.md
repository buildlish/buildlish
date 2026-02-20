---
sidebar_position: 1
---

# Installation & Running

Get Tedred ERP running on your machine.

## Prerequisites

| Requirement | Version | Check |
|------------|---------|-------|
| **Node.js** | >= 20.0.0 | `node --version` |
| **pnpm** | >= 8.0.0 | `pnpm --version` |
| **PostgreSQL** | >= 15 | `psql --version` |

### Install pnpm (if not installed)

```bash
npm install -g pnpm
```

## Installation

```bash
# Clone the repository
git clone https://github.com/tedred/tedred-erp.git
cd tedred-erp

# Install all dependencies (monorepo)
pnpm install
```

## Database Setup

Create a PostgreSQL database for Tedred ERP:

```bash
# Create the database
createdb tedred_erp

# Or via psql
psql -c "CREATE DATABASE tedred_erp;"
```

### Environment Variables

Create a `.env` file in the project root (or copy from `.env.example`):

```bash
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/tedred_erp

# Application
NODE_ENV=development
PORT=3000

# Security (use strong values in production)
JWT_SECRET=your_jwt_secret_key_at_least_32_characters_long
SESSION_SECRET=your_session_secret_key_at_least_32_characters
ENCRYPTION_KEY=your_encryption_key_must_be_32_characters_long!

# CORS (frontend dev server)
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
```

## Running in Development

The monorepo uses [Turborepo](https://turbo.build/) to run all packages in parallel:

```bash
# Start everything (backend + frontend)
pnpm dev
```

This runs:

| Service | URL | What It Does |
|---------|-----|-------------|
| **Backend** (Express) | `http://localhost:3000` | API server, module loader, WebSocket |
| **Frontend** (Vite) | `http://localhost:5173` | React SPA with hot reload |

### Running Individual Services

```bash
# Backend only (apps/main)
cd apps/main && pnpm dev

# Frontend only (modules/web)
cd modules/web && pnpm dev
```

## First-Time Setup

When the backend starts for the first time, it:

1. **Discovers modules** — scans `modules/` for `manifest.json` files
2. **Creates tables** — auto-generates PostgreSQL tables from model schemas
3. **Seeds data** — populates apps, menus, views, and reference data
4. **Mounts APIs** — generates REST endpoints for all models

### Admin Account Setup

After the server starts, create the initial admin account:

```bash
# Via the setup endpoint
curl -X POST http://localhost:3000/api/auth/setup-admin \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin",
    "email": "admin@tedred.com",
    "password": "your-secure-password"
  }'
```

Or visit `http://localhost:5173` — the frontend will show a database setup wizard on first launch.

## Verify Installation

### Health Check

```bash
curl http://localhost:3000/health
# { "status": "ok", "timestamp": "..." }
```

### API Info

```bash
curl http://localhost:3000/api
# { "message": "Tedred ERP API", "version": "1.0.0", "status": "running" }
```

### API Documentation

```bash
curl http://localhost:3000/api/docs
# Lists all auto-generated API endpoints
```

## Building for Production

```bash
# Build all packages
pnpm build

# Start in production mode
pnpm start
```

## Project Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all services in development mode |
| `pnpm build` | Build all packages for production |
| `pnpm start` | Start in production mode |
| `pnpm lint` | Run linting across all packages |
| `pnpm type-check` | TypeScript type checking |
| `pnpm clean` | Remove all `node_modules` and build artifacts |
| `pnpm format` | Format code with Prettier |

## Troubleshooting

### Port Already in Use

```bash
# Find what's using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or use a different port
PORT=3001 pnpm dev
```

### Database Connection Failed

1. Verify PostgreSQL is running: `pg_isready`
2. Check your `DATABASE_URL` in `.env`
3. Ensure the database exists: `psql -l | grep tedred_erp`

### Module Resolution Errors

```bash
# Clean and reinstall
pnpm clean
pnpm install
```

## Next Steps

- [Architecture Overview](../core-concepts/architecture) — understand the monorepo and module system
- [Module Tutorial](../guides/module-tutorial) — build your first module from scratch
