---
sidebar_position: 1
---

# Tutorial: Building a Module from Scratch

This guide walks you through creating a complete "Library" module for managing books, including models, views, business logic, workflows, and translations.

## Step 1: Create the Manifest

Create the file `modules/library/manifest.json`:

```json
{
  "name": "Library",
  "code": "library",
  "version": "1.0.0",
  "description": "Book lending and library management",
  "author": "Your Name",
  "category": "Services",
  "system": false,
  "moduleClass": "LibraryModule",
  "entryPoint": "./index.ts",
  "dependencies": [],
  "app": {
    "icon": "book-open",
    "color": "#059669",
    "sequence": 50,
    "category": "Services",
    "description": "Manage books, members, and lending"
  },
  "data": ["data/categories.ts"],
  "menus": [
    {
      "name": "Catalog",
      "code": "library_catalog",
      "icon": "library",
      "sequence": 10,
      "metadata": { "defaultOpen": true },
      "children": [
        {
          "name": "Books",
          "code": "library_books",
          "model": "Book",
          "view_id": "book.list",
          "view_type": "list",
          "icon": "book",
          "sequence": 1
        },
        {
          "name": "Authors",
          "code": "library_authors",
          "model": "Author",
          "view_id": "author.list",
          "view_type": "list",
          "icon": "user",
          "sequence": 2
        }
      ]
    },
    {
      "name": "Lending",
      "code": "library_lending",
      "icon": "repeat",
      "sequence": 20,
      "children": [
        {
          "name": "Loans",
          "code": "library_loans",
          "model": "BookLoan",
          "view_id": "bookloan.list",
          "view_type": "list",
          "icon": "arrow-right-left",
          "sequence": 1
        }
      ]
    }
  ]
}
```

## Step 2: Create the Module Class

Create the file `modules/library/index.ts`:

```typescript
import { logger, Express } from '@tedred/core'

export class LibraryModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Library module...')

    const { registerLibraryModels } = await import('./models/index.js')
    await registerLibraryModels()

    const { BaseModel } = await import('@tedred/core')
    await BaseModel.createAllTables()

    this.initialized = true
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    const { ApiRouter } = await import('@tedred/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Library module data...')
  }
}
```

## Step 3: Define Models

### Book Model

Create `modules/library/models/Book.model.ts`:

```typescript
import { BaseModel, Model, SequenceService } from '@tedred/core'
import type { WorkflowDefinition } from '@tedred/core'

@Model({
  tableName: 'books',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class Book extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', length: 20 },
    title: { type: 'string', required: true, length: 255, translate: true },
    description: { type: 'text', translate: true },
    isbn: { type: 'string', length: 20, unique: true },
    authorId: { type: 'uuid', reference: { table: 'authors', field: 'id' } },
    category: {
      type: 'enum',
      enumName: 'book_category_enum',
      enum: ['fiction', 'non_fiction', 'science', 'history', 'technology', 'other'],
      default: 'other',
    },
    publishedYear: { type: 'integer' },
    pages: { type: 'integer' },
    copies: { type: 'integer', default: '1' },
    availableCopies: {
      type: 'integer',
      compute: 'computeAvailable',
      depends: ['copies'],
    },
    rating: { type: 'decimal', precision: 3, scale: 1 },
    status: {
      type: 'enum',
      enumName: 'book_status_enum',
      enum: ['draft', 'available', 'out_of_stock', 'archived'],
      default: 'draft',
    },
    companyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id' } },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['isbn'], unique: true },
    { columns: ['authorId'] },
    { columns: ['category'] },
  ]

  static relations = {
    author: { type: 'belongsTo', model: 'Author', foreignKey: 'authorId' },
    loans: { type: 'hasMany', model: 'BookLoan', foreignKey: 'bookId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  // ── Workflow ──
  static workflow: WorkflowDefinition = {
    field: 'status',
    states: {
      draft:        { label: 'Draft',        sequence: 1, color: 'gray' },
      available:    { label: 'Available',    sequence: 2, color: 'green' },
      out_of_stock: { label: 'Out of Stock', sequence: 3, color: 'orange' },
      archived:     { label: 'Archived',     sequence: 4, color: 'red' },
    },
    transitions: [
      { from: 'draft',     to: 'available',    label: 'Publish' },
      { from: 'available', to: 'out_of_stock', label: 'Mark Out of Stock' },
      { from: 'out_of_stock', to: 'available', label: 'Restock' },
      { from: ['available', 'out_of_stock'], to: 'archived', label: 'Archive', groups: ['library_admin'] },
      { from: 'archived',  to: 'draft',        label: 'Reset to Draft', groups: ['library_admin'] },
    ],
  }

  // ── Stored Computed Field ──
  static async computeAvailable(data: Record<string, any>): Promise<number> {
    return Number(data.copies) || 0
  }

  // ── Lifecycle Hooks ──
  protected static async beforeCreate(data: Record<string, any>) {
    if (!data.code) {
      data.code = await SequenceService.getNext('library.book')
    }
    return data
  }

  // ── Server Actions ──
  static actions = {
    publish: {
      label: 'Publish',
      method: 'actionPublish',
      states: ['draft'],
    },
    archive: {
      label: 'Archive',
      method: 'actionArchive',
      confirm: 'Are you sure you want to archive these books?',
      multi: true,
      states: ['available', 'out_of_stock'],
      groups: ['library_admin'],
    },
  }

  static async actionPublish(ids: string[]) {
    for (const id of ids) {
      await this.update(id, { status: 'available' })
    }
    return { message: `${ids.length} book(s) published` }
  }

  static async actionArchive(ids: string[]) {
    for (const id of ids) {
      await this.update(id, { status: 'archived' })
    }
    return { message: `${ids.length} book(s) archived` }
  }
}
```

### Author Model

Create `modules/library/models/Author.model.ts`:

```typescript
import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'authors',
  timestamps: true,
  multiTenant: true,
})
export class Author extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200, translate: true },
    biography: { type: 'text', translate: true },
    email: { type: 'email' },
    website: { type: 'url' },
    nationality: { type: 'string', length: 100 },
    birthYear: { type: 'integer' },
    companyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id' } },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static relations = {
    books: { type: 'hasMany', model: 'Book', foreignKey: 'authorId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
```

### Model Registration

Create `modules/library/models/index.ts`:

```typescript
import { ModelRegistry } from '@tedred/core'
import { Book } from './Book.model'
import { Author } from './Author.model'

export const registerLibraryModels = async (): Promise<void> => {
  const models = [Book, Author]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}

export { Book, Author }
```

## Step 4: Create Views

### Book Views

Create `modules/library/views/book.views.ts`:

```typescript
export const bookViews = [
  {
    id: 'book.list',
    name: 'Books',
    model: 'Book',
    type: 'list',
    module: 'library',
    is_default: true,
    definition: {
      id: 'book.list',
      name: 'Books',
      type: 'list',
      model: 'Book',
      fields: {
        code: { type: 'string', string: 'Code' },
        title: { type: 'string', string: 'Title' },
        authorId: { type: 'many2one', string: 'Author', relation: 'authors' },
        isbn: { type: 'string', string: 'ISBN' },
        category: { type: 'enum', string: 'Category', widget: 'badge' },
        copies: { type: 'integer', string: 'Copies' },
        availableCopies: { type: 'integer', string: 'Available' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true,
      create: true,
      edit: true,
      delete: true,
      filters: [
        { id: 'available', name: 'Available', domain: [['status', '=', 'available']], default: true },
        { id: 'draft', name: 'Draft', domain: [['status', '=', 'draft']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['title'],
      limit: 20,
    },
  },
  {
    id: 'book.form',
    name: 'Book',
    model: 'Book',
    type: 'form',
    module: 'library',
    is_default: true,
    definition: {
      id: 'book.form',
      name: 'Book',
      type: 'form',
      model: 'Book',
      edit: true,
      fields: {
        code: { type: 'string', string: 'Code', readonly: true },
        title: { type: 'string', string: 'Title', required: true },
        isbn: { type: 'string', string: 'ISBN' },
        authorId: { type: 'many2one', string: 'Author', relation: 'authors' },
        category: { type: 'enum', string: 'Category' },
        status: { type: 'enum', string: 'Status' },
        publishedYear: { type: 'integer', string: 'Published Year' },
        pages: { type: 'integer', string: 'Pages' },
        copies: { type: 'integer', string: 'Total Copies' },
        availableCopies: { type: 'integer', string: 'Available Copies', readonly: true },
        rating: { type: 'decimal', string: 'Rating' },
        description: { type: 'text', string: 'Description' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'title', 'authorId', 'status', 'isbn', 'category'] },
        ],
        tabs: [
          {
            name: 'Details',
            groups: [
              { string: 'Publication', columns: 2, fields: ['publishedYear', 'pages', 'rating'] },
              { string: 'Inventory', columns: 2, fields: ['copies', 'availableCopies'] },
            ],
          },
          {
            name: 'Description',
            groups: [
              { columns: 1, fields: ['description'] },
            ],
          },
        ],
        footer: [
          { fields: ['chatter'] },
        ],
      },
    },
  },
]
```

### Views Barrel

Create `modules/library/views/index.ts`:

```typescript
import { bookViews } from './book.views'

export const allViews = [
  ...bookViews,
]
```

## Step 5: Add Translations

Create `modules/library/i18n/en_US.ts`:

```typescript
export default {
  'library.menu.catalog': 'Catalog',
  'library.menu.books': 'Books',
  'library.menu.authors': 'Authors',
  'library.menu.lending': 'Lending',
  'library.action.publish': 'Publish',
  'library.action.archive': 'Archive',
  'library.message.published': '{count} book(s) published',
  'library.message.archived': '{count} book(s) archived',
}
```

Create `modules/library/i18n/ar_SA.ts`:

```typescript
export default {
  'library.menu.catalog': 'الكتالوج',
  'library.menu.books': 'الكتب',
  'library.menu.authors': 'المؤلفون',
  'library.menu.lending': 'الإعارة',
  'library.action.publish': 'نشر',
  'library.action.archive': 'أرشفة',
  'library.message.published': 'تم نشر {count} كتاب',
  'library.message.archived': 'تم أرشفة {count} كتاب',
}
```

## Step 6: Add Seed Data

Create `modules/library/data/categories.ts`:

```typescript
import { logger } from '@tedred/core'

export async function seedCategories() {
  const { Sequence } = await import('../../base/models/index.js')

  await Sequence.createOrUpdate({
    code: 'library.book',
    name: 'Library Book Sequence',
    prefix: 'BK',
    separator: '-',
    paddingLength: 5,
    resetPeriod: 'never',
    format: '{PREFIX}{SEP}{VALUE}',
  })

  logger.info('Library seed data loaded')
}
```

## Step 7: Add a Custom Widget (Optional)

Create `modules/library/components/widgets/isbn_lookup.tsx`:

```typescript
import React, { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Search } from 'lucide-react'
import type { WidgetProps } from '@/lib/widgetRegistry'

const IsbnLookup: React.FC<WidgetProps> = ({
  name,
  value,
  onChange,
  readonly,
}) => {
  const [loading, setLoading] = useState(false)

  const handleLookup = async () => {
    if (!value || readonly) return
    setLoading(true)
    // Custom lookup logic here
    setLoading(false)
  }

  return (
    <div className="flex gap-2">
      <Input
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={readonly}
        placeholder="Enter ISBN..."
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={handleLookup}
        disabled={readonly || loading}
      >
        <Search className="h-4 w-4" />
      </Button>
    </div>
  )
}

export default IsbnLookup
```

Then reference it in your view:

```typescript
isbn: { type: 'string', string: 'ISBN', widget: 'isbn_lookup' },
```

## Final File Structure

```
modules/library/
├── manifest.json
├── index.ts
├── models/
│   ├── Book.model.ts
│   ├── Author.model.ts
│   └── index.ts
├── views/
│   ├── book.views.ts
│   └── index.ts
├── i18n/
│   ├── en_US.ts
│   └── ar_SA.ts
├── data/
│   └── categories.ts
└── components/
    └── widgets/
        └── isbn_lookup.tsx
```

## What Happens on Startup

When the server starts, the `ModuleLoader` discovers your module and:

1. **Discovers** `manifest.json` in `modules/library/`
2. **Resolves** dependencies (none in this case)
3. **Initializes** — calls `LibraryModule.initialize()`:
   - Registers `Book` and `Author` models in `ModelRegistry`
   - Creates `books` and `authors` tables in PostgreSQL
4. **Generates APIs** — calls `LibraryModule.generateApis(app)`:
   - Mounts 16 REST endpoints per model under `/api/v1/books` and `/api/v1/authors`
5. **Seeds** — from `manifest.json`:
   - Creates the "Library" app in the app launcher
   - Creates the menu hierarchy (Catalog, Lending)
   - Seeds all views from `views/index.ts`
   - Runs `data/categories.ts` seed data

Your module is now live with full CRUD APIs, a complete UI, workflow state management, and multi-language support.
