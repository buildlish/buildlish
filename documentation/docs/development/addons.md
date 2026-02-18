# Addon Development

Addons are the primary way to extend Tedred ERP functionality. They allow you to add custom models, views, routes, and business logic without modifying the core system.

## 🎯 What are Addons?

Addons are self-contained modules that can be:
- **Dynamically loaded** from any filesystem path
- **Enabled/disabled** at runtime
- **Developed independently** of the core system
- **Distributed separately** as packages

## 📁 Addon Structure

Every addon follows a standardized structure:

```
my-addon/
├── manifest.json          # Addon metadata and configuration
├── models/                # Data models
│   └── MyModel.js
├── views/                 # UI components (React)
│   ├── MyListView.js
│   └── MyFormView.js
├── routes/                # API endpoints
│   └── api.js
├── hooks/                 # Lifecycle hooks
│   ├── install.js
│   ├── enable.js
│   └── disable.js
├── static/                # Static assets (CSS, images)
│   └── styles.css
├── tests/                 # Unit and integration tests
└── README.md              # Addon documentation
```

## 📋 Manifest Configuration

The `manifest.json` file defines your addon's metadata:

```json
{
  "name": "my-addon",
  "version": "1.0.0",
  "description": "My awesome addon for Tedred ERP",
  "author": "Your Name <your.email@example.com>",
  "license": "MIT",
  "homepage": "https://github.com/yourusername/my-addon",

  "dependencies": {
    "tedred-erp": ">=1.0.0",
    "lodash": "^4.17.21"
  },

  "models": [
    "models/MyModel.js",
    "models/AnotherModel.js"
  ],

  "views": [
    "views/MyListView.js",
    "views/MyFormView.js"
  ],

  "routes": [
    "routes/api.js"
  ],

  "menus": [
    {
      "name": "My Addon",
      "code": "my_addon",
      "path": "/my-addon",
      "icon": "extension",
      "sequence": 50,
      "parent_id": null
    }
  ],

  "hooks": {
    "onInstall": "hooks/install.js",
    "onUninstall": "hooks/uninstall.js",
    "onEnable": "hooks/enable.js",
    "onDisable": "hooks/disable.js"
  },

  "permissions": [
    {
      "name": "my_addon.read",
      "description": "Read access to My Addon"
    },
    {
      "name": "my_addon.write",
      "description": "Write access to My Addon"
    }
  ]
}
```

## 🗃️ Creating Models

Addon models use the same BaseModel class as core modules:

```javascript
// models/MyModel.js
import { BaseModel, Model, FieldTypes } from '@tedred/core';

@Model({
  tableName: 'addon_my_items',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true
})
export class MyItem extends BaseModel {
  static schema = {
    // Basic fields
    name: FieldTypes.VARCHAR(255),
    code: FieldTypes.VARCHAR(100),
    description: FieldTypes.TEXT,

    // Numeric fields
    quantity: FieldTypes.INTEGER,
    price: FieldTypes.DECIMAL(10, 2),

    // Date fields
    start_date: FieldTypes.DATE,
    end_date: FieldTypes.DATE,

    // Boolean fields
    is_active: FieldTypes.BOOLEAN,
    is_featured: FieldTypes.BOOLEAN,

    // Relations
    category_id: FieldTypes.UUID,
    user_id: FieldTypes.UUID,

    // JSON field for flexible data
    metadata: FieldTypes.JSONB,

    // Arrays
    tags: FieldTypes.TEXT_ARRAY,

    // Computed field
    total_value: {
      type: FieldTypes.DECIMAL(12, 2),
      compute: function() {
        return (this.quantity || 0) * (this.price || 0);
      }
    }
  };

  // Custom methods
  static async getActiveItems() {
    return this.findMany({
      where: { is_active: true },
      orderBy: { created_at: 'desc' }
    });
  }

  async activate() {
    this.is_active = true;
    return this.save();
  }
}

export default MyItem;
```

## 🎨 Creating Views

Addon views are React components that integrate with the Tedred UI framework:

```javascript
// views/MyListView.js
import React from 'react';
import { ListView } from '@tedred/module-web';

export default function MyAddonListView() {
  return (
    <ListView
      model="MyItem"
      title="My Addon Items"
      fields={[
        { name: 'name', label: 'Name', sortable: true },
        { name: 'code', label: 'Code', sortable: true },
        { name: 'quantity', label: 'Quantity', type: 'number' },
        { name: 'price', label: 'Price', type: 'currency' },
        { name: 'is_active', label: 'Active', type: 'boolean' },
        { name: 'created_at', label: 'Created', type: 'datetime' }
      ]}
      filters={[
        { name: 'is_active', label: 'Status', type: 'boolean' },
        { name: 'category_id', label: 'Category', type: 'many2one', relation: 'Category' }
      ]}
      actions={[
        'create',
        'edit',
        'delete',
        {
          name: 'activate',
          label: 'Activate',
          icon: 'play_arrow',
          action: async (records) => {
            await Promise.all(records.map(r => r.activate()));
          }
        }
      ]}
      searchFields={['name', 'code', 'description']}
      defaultOrderBy={{ field: 'name', direction: 'asc' }}
      pageSize={20}
    />
  );
}
```

```javascript
// views/MyFormView.js
import React from 'react';
import { FormView } from '@tedred/module-web';

export default function MyAddonFormView() {
  return (
    <FormView
      model="MyItem"
      title="My Addon Item"
      layout={[
        {
          type: 'group',
          label: 'Basic Information',
          fields: [
            { name: 'name', required: true, span: 2 },
            { name: 'code', required: true, span: 1 },
            { name: 'description', type: 'textarea', span: 3 }
          ]
        },
        {
          type: 'group',
          label: 'Details',
          fields: [
            { name: 'quantity', type: 'number', span: 1 },
            { name: 'price', type: 'currency', span: 1 },
            { name: 'category_id', type: 'many2one', relation: 'Category', span: 1 },
            { name: 'is_active', type: 'boolean', span: 1 },
            { name: 'is_featured', type: 'boolean', span: 1 }
          ]
        },
        {
          type: 'group',
          label: 'Metadata',
          fields: [
            { name: 'tags', type: 'tags', span: 2 },
            { name: 'metadata', type: 'json', span: 3 }
          ]
        }
      ]}
      validationRules={{
        name: 'required|min:2|max:255',
        code: 'required|unique:addon_my_items,code',
        price: 'numeric|min:0',
        quantity: 'integer|min:0'
      }}
      onBeforeSave={(data) => {
        // Custom validation or data transformation
        if (data.quantity && data.price) {
          data.total_value = data.quantity * data.price;
        }
        return data;
      }}
    />
  );
}
```

## 🛤️ Creating Routes

Add custom API endpoints for your addon:

```javascript
// routes/api.js
import { Router } from 'express';
import { MyItem } from '../models/MyModel.js';
import { auth, permissions } from '@tedred/core';

const router = Router();

// Get all items with filtering and pagination
router.get('/my-addon/items',
  auth.required,
  permissions.check('my_addon.read'),
  async (req, res) => {
    try {
      const { page = 1, limit = 20, search, category_id, is_active } = req.query;

      const where = {};
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { code: { contains: search } },
          { description: { contains: search } }
        ];
      }
      if (category_id) where.category_id = category_id;
      if (is_active !== undefined) where.is_active = is_active === 'true';

      const items = await MyItem.findMany({
        where,
        orderBy: { name: 'asc' },
        limit: Number(limit),
        offset: (Number(page) - 1) * Number(limit),
        include: ['category', 'user']
      });

      const total = await MyItem.count({ where });

      res.json({
        success: true,
        data: items,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
);

// Create new item
router.post('/my-addon/items',
  auth.required,
  permissions.check('my_addon.write'),
  async (req, res) => {
    try {
      const item = await MyItem.create({
        ...req.body,
        user_id: req.user.id
      });

      res.status(201).json({
        success: true,
        data: item
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  }
);

// Bulk activate items
router.post('/my-addon/items/activate',
  auth.required,
  permissions.check('my_addon.write'),
  async (req, res) => {
    try {
      const { ids } = req.body;

      await MyItem.updateMany(
        { id: { in: ids } },
        { is_active: true }
      );

      res.json({
        success: true,
        message: `Activated ${ids.length} items`
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  }
);

// Custom analytics endpoint
router.get('/my-addon/analytics',
  auth.required,
  permissions.check('my_addon.read'),
  async (req, res) => {
    try {
      const stats = await MyItem.aggregate([
        {
          _count: { id: true },
          _sum: { quantity: true, total_value: true },
          _avg: { price: true }
        },
        {
          groupBy: ['is_active'],
          _count: { id: true }
        }
      ]);

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
);

export default router;
```

## 🪝 Lifecycle Hooks

Hooks allow you to run custom code during addon lifecycle events:

```javascript
// hooks/install.js
export default async function onInstall() {
  console.log('Installing My Addon...');

  // Create default data
  const { Category } = await import('@tedred/module-base');

  await Category.create({
    name: 'My Addon Category',
    code: 'MY_ADDON',
    description: 'Default category for My Addon items'
  });

  console.log('My Addon installed successfully!');
}
```

```javascript
// hooks/enable.js
export default async function onEnable() {
  console.log('Enabling My Addon...');

  // Register event listeners
  const { EventBus } = await import('@tedred/core');

  EventBus.on('user.created', async (userData) => {
    // Create default items for new users
    const { MyItem } = await import('../models/MyModel.js');

    await MyItem.create({
      name: 'Welcome Item',
      code: 'WELCOME',
      description: 'Welcome to My Addon!',
      user_id: userData.id,
      is_active: true
    });
  });

  console.log('My Addon enabled successfully!');
}
```

```javascript
// hooks/disable.js
export default async function onDisable() {
  console.log('Disabling My Addon...');

  // Clean up event listeners
  const { EventBus } = await import('@tedred/core');
  EventBus.off('user.created');

  console.log('My Addon disabled successfully!');
}
```

## 📦 Installing and Managing Addons

### Installing an Addon

1. **Place in addons directory**:
```bash
# Copy addon to addons path
cp -r my-addon /path/to/addons/

# Or clone from git
cd /path/to/addons
git clone https://github.com/username/my-addon.git
```

2. **Install dependencies**:
```bash
cd /path/to/addons/my-addon
npm install
```

3. **Reload addons**:
```bash
# Via API
curl -X POST http://localhost:3000/api/addons/reload

# Or restart the application
```

### Managing via API

```bash
# List all addons
curl http://localhost:3000/api/addons

# Enable addon
curl -X POST http://localhost:3000/api/addons/my-addon/enable

# Disable addon
curl -X POST http://localhost:3000/api/addons/my-addon/disable

# Reload addons
curl -X POST http://localhost:3000/api/addons/reload
```

## 🧪 Testing Addons

Create comprehensive tests for your addon:

```javascript
// tests/MyModel.test.js
import { MyItem } from '../models/MyModel.js';
import { testUtils } from '@tedred/core';

describe('MyItem Model', () => {
  beforeEach(async () => {
    await testUtils.clearDatabase();
  });

  test('should create item with valid data', async () => {
    const item = await MyItem.create({
      name: 'Test Item',
      code: 'TEST001',
      quantity: 10,
      price: 99.99
    });

    expect(item.id).toBeDefined();
    expect(item.name).toBe('Test Item');
    expect(item.total_value).toBe(999.90);
  });

  test('should validate required fields', async () => {
    await expect(MyItem.create({})).rejects.toThrow('name is required');
  });

  test('should enforce unique code', async () => {
    await MyItem.create({ name: 'Item 1', code: 'UNIQUE' });
    await expect(
      MyItem.create({ name: 'Item 2', code: 'UNIQUE' })
    ).rejects.toThrow('code must be unique');
  });
});
```

## 📝 Best Practices

### 1. **Naming Conventions**
- Use descriptive addon names: `inventory-management`, `sales-reporting`
- Prefix table names: `addon_inventory_items`
- Use consistent field naming: `created_at`, `updated_at`, `is_active`

### 2. **Data Safety**
- Always use transactions for complex operations
- Implement proper validation
- Handle errors gracefully
- Use soft deletes for important data

### 3. **Performance**
- Add database indexes for frequently queried fields
- Use pagination for large datasets
- Implement caching for expensive operations
- Minimize database queries in loops

### 4. **Security**
- Validate all input data
- Use parameterized queries
- Implement proper permissions
- Sanitize user-generated content

### 5. **Maintainability**
- Write comprehensive tests
- Document your code
- Follow TypeScript best practices
- Keep functions small and focused

## 🚀 Advanced Features

### Inter-Addon Communication

```javascript
// Addon A - emit event
import { EventBus } from '@tedred/core';

await EventBus.emit('inventory.item.updated', {
  itemId: item.id,
  oldQuantity: 10,
  newQuantity: 15
});

// Addon B - listen for event
EventBus.on('inventory.item.updated', async (data) => {
  await updateSalesForecasting(data.itemId, data.newQuantity);
});
```

### Custom Field Types

```javascript
// Define custom field type
import { FieldTypes } from '@tedred/core';

FieldTypes.register('PRODUCT_CODE', {
  sqlType: 'VARCHAR(20)',
  validate: (value) => {
    if (!/^[A-Z]{2}\d{4}$/.test(value)) {
      throw new Error('Product code must be 2 letters followed by 4 digits');
    }
  },
  format: (value) => value.toUpperCase()
});

// Use in model
static schema = {
  product_code: FieldTypes.PRODUCT_CODE
};
```

### Dynamic Menus

```javascript
// Add menu items dynamically
import { Menu } from '@tedred/module-base';

await Menu.create({
  name: 'My Reports',
  code: 'my_addon_reports',
  path: '/my-addon/reports',
  icon: 'analytics',
  parent_id: reportsMenuId,
  sequence: 10
});
```

---

With this comprehensive addon system, you can extend Tedred ERP with any functionality you need while maintaining clean separation of concerns and easy maintainability.