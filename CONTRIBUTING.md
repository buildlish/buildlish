# Contributing to Buildlish

Thanks for your interest in contributing! This guide will help you get started.

## Development Setup

```bash
git clone https://github.com/buildlish/buildlish.git
cd buildlish
pnpm install
cp .env.example .env
# Edit .env with your database credentials
pnpm dev
```

## Project Structure

- `packages/core/` — Framework core (ORM, API engine, auth, module loader)
- `packages/cli/` — CLI tool
- `modules/` — All application modules (base, web, crm, sales, etc.)
- `services/` — Standalone services (platform website)

## Module Development

### Creating a New Module

```bash
pnpm buildlish generate module my_module
```

Or manually create the directory structure:

```
modules/my_module/
  manifest.json
  package.json
  index.ts
  models/
    index.ts
    MyModel.model.ts
  views/
    index.ts
    mymodel.views.ts
  menus/
    index.ts
  i18n/
    en_US.ts
```

### Conventions

- **Model table names**: `snake_case` (e.g., `crm_leads`, `sales_orders`)
- **Model class names**: `PascalCase` (e.g., `CrmLead`, `SalesOrder`)
- **View IDs**: `{modelname}.{type}` lowercase (e.g., `crmlead.list`)
- **View `model` field**: Use class name (e.g., `CrmLead`)
- **i18n keys**: `{module}.{section}.{key}` (e.g., `crm.field.name`)
- **Manifest `models` array**: MUST list all table names

### Model References

Always use object form for foreign keys:

```typescript
// Correct
categoryId: {
  type: 'uuid',
  reference: { table: 'categories', field: 'id', onDelete: 'SET NULL' }
}

// Wrong - will fail validation
categoryId: { type: 'uuid', reference: 'categories' }
```

### Enum Fields

Always include `enumName` for database type creation:

```typescript
status: {
  type: 'enum',
  enumName: 'my_module_status_enum',
  enum: ['draft', 'active', 'archived'],
  default: 'draft'
}
```

## Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Ensure the dev server starts without errors: `pnpm dev`
5. Commit with a clear message
6. Open a pull request

## Reporting Issues

Open an issue at [github.com/buildlish/buildlish/issues](https://github.com/buildlish/buildlish/issues) with:

- Steps to reproduce
- Expected behavior
- Actual behavior
- Environment (Node.js version, OS, database)

## Code Style

- TypeScript strict mode
- No `any` where avoidable
- Prefer `const` over `let`
- Use meaningful variable names
- No unnecessary comments — code should be self-documenting

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
