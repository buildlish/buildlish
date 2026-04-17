# Base Module

The Base module contains all foundational models and services for Buildlish.

## Models

### Company & Organization
- **Company**: Multi-company support with hierarchy
- **Department**: Organizational departments with hierarchy
- **Branch**: Physical locations/branches

### Users & Authentication
- **User**: User accounts with roles and permissions
- **Session**: User sessions tracking
- **Activity**: User activity logging

### Geographic Data
- **Country**: Country information
- **State**: States/provinces
- **City**: Cities

### Configuration
- **Language**: System languages
- **Currency**: Supported currencies
- **Setting**: System/company/user settings
- **Sequence**: Document numbering sequences

## Features

### Auto Table Creation
All models automatically create their database tables when registered. No migrations needed!

### Multi-Tenancy
Most models support row-level multi-tenancy automatically.

### Soft Delete
Entities are soft-deleted by default and can be restored.

### Audit Trail
All changes are automatically tracked in audit logs.

## Usage

```typescript
import { User, Company, Currency } from '@buildlish/module-base'

// Create a new company
const company = await Company.create({
  code: 'ACME',
  name: 'Acme Corporation',
  type: 'corporation',
  defaultCurrency: 'USD'
})

// Create a user
const user = await User.create({
  username: 'john.doe',
  email: 'john@acme.com',
  firstName: 'John',
  lastName: 'Doe',
  password: 'securepassword',
  companyId: company.id
})

// Find users by company
const users = await User.findAll({
  where: { companyId: company.id },
  include: ['company', 'department']
})
```

## Model Features

### Field Types (40+ Types)
- Basic: string, text, integer, float, boolean, date, timestamp
- Advanced: uuid, email, url, phone, password, slug, color
- PostgreSQL: jsonb, array, inet, point, polygon, tsvector
- Financial: money, decimal
- And many more...

### Relations
- One-to-Many (hasMany)
- Many-to-One (belongsTo)
- Many-to-Many (through junction tables)

### Validation
- Required fields
- Unique constraints
- Check constraints
- Enum validations
- Custom validators

## Initialization

The module auto-initializes when imported:

```typescript
import { BaseModule } from '@buildlish/module-base'

// Manually initialize (if needed)
await BaseModule.initialize()

// Seed default data
await BaseModule.seed()
```