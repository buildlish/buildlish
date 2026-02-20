---
sidebar_position: 1
slug: /
---

# Welcome to Tedred ERP

**Tedred ERP** is a modern, modular enterprise resource planning platform built with TypeScript. It's designed for developers who want to build, extend, and customize business applications without touching the core.

## What Makes Tedred Different

### Fully Modular Architecture
Everything is a module — from CRM and Sales to Inventory and HR. Each module is self-contained with its own models, views, menus, translations, and business logic.

### 50+ Field Types
Built-in ORM supporting 50+ PostgreSQL field types with automatic table creation, migrations, and schema management.

### View-Driven UI
Define list, form, kanban, and calendar views as JSON objects. The framework renders them automatically with zero frontend code.

### Widget Auto-Discovery
Drop a React component into `modules/<module>/components/widgets/` and it's instantly available in any view. No registration needed.

### Built-in Security
Three-layer security: model-level ACL, row-level record rules, and field-level read/write groups — all declarative.

### Multi-Language & RTL
Full i18n with auto-discovered translations, field-level translation storage, and RTL layout support.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Express + TypeScript |
| Frontend | React + Vite + ShadCN UI + Tailwind CSS + Zustand |
| Database | PostgreSQL |
| Real-time | WebSocket (Socket.IO) |
| Package Manager | pnpm (monorepo with Turborepo) |

## Quick Start

```bash
git clone https://github.com/tedred/tedred-erp.git
cd tedred-erp
pnpm install
pnpm dev
```

Backend runs at `http://localhost:3000`, frontend at `http://localhost:5173`.

See the [Installation Guide](./getting-started/installation) for full setup instructions.

## Documentation

| Section | What You'll Learn |
|---------|------------------|
| [Getting Started](./getting-started/installation) | Installation, running, and first setup |
| [Architecture](./core-concepts/architecture) | Monorepo structure, module system, manifest files |
| [Models](./core-concepts/models) | Defining database tables, fields, relations, CRUD |
| [Views](./core-concepts/views) | List, form, kanban, calendar views and layout system |
| [Widgets](./core-concepts/widgets) | Built-in field components and custom widgets |
| [Business Logic](./core-concepts/business-logic) | Hooks, workflows, computed fields, actions, sequences |
| [Security](./core-concepts/security) | ACL, record rules, field security |
| [API Reference](./core-concepts/api) | REST endpoints, pagination, filtering |
| [Internationalization](./core-concepts/i18n) | Translations, field translation, RTL |
| [Module Tutorial](./guides/module-tutorial) | Step-by-step guide to building a complete module |

## Community

- **GitHub**: [tedred/tedred-erp](https://github.com/tedred/tedred-erp)
- **Issues**: [Report bugs or request features](https://github.com/tedred/tedred-erp/issues)
- **Discussions**: [Community discussions](https://github.com/tedred/tedred-erp/discussions)
