---
sidebar_position: 1
slug: /
---

# Welcome to Tedred ERP

**Tedred ERP** is a modern, modular ERP platform built for the future of business software. Designed with modularity, scalability, and developer experience at its core.

## 🚀 What Makes Tedred Different

### 🧩 **Fully Modular Architecture**
Everything is a module - from core components to UI views. Build, extend, and customize without touching the core.

### 🔌 **Dynamic Addon System**
Load custom modules from any path. Create addons that extend functionality without modifying the base system.

### 💾 **Custom ORM with 40+ Field Types**
Built-in ORM supporting 40+ PostgreSQL field types (2x more than Odoo) with automatic table generation.

### ⚡ **Modern Tech Stack**
- **TypeScript** for type safety
- **React** for dynamic UIs
- **PostgreSQL** for robust data storage
- **Redis** for high-performance caching
- **Docker** for easy deployment

### 🎯 **Developer First**
- Hot module reloading
- TypeScript decorators
- Comprehensive API
- Auto-generated documentation

## 🏗️ Core Features

- **Multi-tenancy** at row level
- **Event-driven architecture** with EventBus
- **Multiple view types** (List, Form, Kanban, Calendar, Gantt, etc.)
- **Dynamic menu system** with auto-registration
- **Role-based permissions** with fine-grained access control
- **Real-time updates** with WebSocket support
- **RESTful API** with OpenAPI documentation

## 📦 Quick Start

Get Tedred ERP running in under 5 minutes:

```bash
# Clone the repository
git clone https://github.com/tedred/tedred-erp
cd tedred-erp

# Install dependencies
pnpm install

# Start with Docker
./scripts/start-docker.sh

# Or run locally
pnpm dev
```

## 🧭 Where to Go Next

import DocCardList from '@theme/DocCardList';

<DocCardList />

## 💡 Why Choose Tedred ERP?

| Feature | Tedred ERP | Traditional ERP | Odoo |
|---------|------------|-----------------|------|
| **Modularity** | ✅ Everything is modular | ❌ Monolithic | 🟨 Limited |
| **Field Types** | ✅ 40+ PostgreSQL types | ❌ Basic types | 🟨 20 types |
| **Dynamic Loading** | ✅ Runtime addon loading | ❌ Static modules | ❌ No |
| **TypeScript** | ✅ Full TypeScript | ❌ No | 🟨 Partial |
| **Modern UI** | ✅ React-based | ❌ Legacy frameworks | 🟨 Owl.js |
| **API First** | ✅ RESTful + GraphQL | 🟨 Limited API | 🟨 XML-RPC |
| **Docker Ready** | ✅ Full containerization | 🟨 Manual setup | 🟨 Community images |

## 🤝 Community & Support

- **GitHub**: [tedred/tedred-erp](https://github.com/tedred/tedred-erp)
- **Documentation**: You're reading it!
- **Issues**: [Report bugs or request features](https://github.com/tedred/tedred-erp/issues)
- **Discussions**: [Community discussions](https://github.com/tedred/tedred-erp/discussions)

---

Ready to build the future of business software? Let's get started! 🚀
