# Web Module

The Web module provides a comprehensive view system for Buildlish with support for multiple view types and full customization.

## View Types

### 1. List View
- Table-based data display
- Sorting, filtering, pagination
- Inline actions (edit, delete)
- Bulk operations
- Column customization

### 2. Form View
- Create/Edit/View modes
- Field validation
- Dynamic field types
- Conditional visibility
- Related data handling

### 3. Kanban View
- Drag-and-drop cards
- Grouped columns
- WIP limits
- Card customization
- Status transitions

### 4. Calendar View
- Month/Week/Day views
- Event management
- Drag to reschedule
- Color coding
- Recurring events support

### 5. Graph View (Coming Soon)
- Bar, Line, Pie charts
- Real-time data
- Interactive legends
- Export capabilities

### 6. Pivot View (Coming Soon)
- Data aggregation
- Drag-and-drop dimensions
- Calculated measures
- Export to Excel

### 7. Map View (Coming Soon)
- Geographic visualization
- Clustering
- Heat maps
- Custom markers

## Features

### View Definition
```typescript
const myView: ViewDefinition = {
  id: 'model.list',
  name: 'My List View',
  type: 'list',
  model: 'MyModel',
  fields: {
    name: { type: 'string', string: 'Name' },
    status: { type: 'selection', string: 'Status', widget: 'badge' },
    date: { type: 'date', string: 'Date' }
  },
  filters: [...],
  actions: [...],
  search: true,
  create: true,
  edit: true,
  delete: true
}
```

### Field Types
- Basic: string, text, integer, float, boolean
- Date/Time: date, datetime, time
- Special: email, url, phone, password, color
- Relations: many2one, one2many, many2many
- Advanced: jsonb, array, file, image

### Field Widgets
- badge: Colored badge display
- boolean: Checkbox/toggle
- selection: Dropdown
- date/datetime: Date pickers
- rich-text: WYSIWYG editor
- tags: Multi-select tags
- progress: Progress bar
- rating: Star rating

## Usage

### Registering a View
```typescript
import { ViewRegistry } from '@buildlish/module-web'

ViewRegistry.registerView(myView)
```

### Custom Component
```typescript
import { ViewRegistry } from '@buildlish/module-web'

const MyCustomListView = ({ view, data }) => {
  return <div>Custom view implementation</div>
}

ViewRegistry.registerComponent('list', MyCustomListView, priority: 10)
```

### Rendering Views
```typescript
import { ViewRenderer } from '@buildlish/module-web'

// By view ID
<ViewRenderer viewId="company.list" data={companies} />

// By model and type
<ViewRenderer model="Company" type="kanban" data={companies} />

// Dynamic view selection
<DynamicView model="User" viewProps={{ onCreate: handleCreate }} />
```

## View Inheritance

Views can be extended and customized:

```typescript
// Inherit from existing view
const customUserList = {
  ...userListView,
  id: 'user.list.custom',
  fields: {
    ...userListView.fields,
    customField: { type: 'string', string: 'Custom' }
  }
}

// Override component
ViewRegistry.registerView(customUserList, MyCustomUserList)
```

## Actions & Events

### Standard Actions
- onCreate: Triggered when create button clicked
- onEdit: Triggered when editing a record
- onDelete: Triggered when deleting records
- onSelect: Triggered when selecting rows
- onAction: Custom action handler

### Custom Actions
```typescript
const view = {
  actions: [{
    id: 'export',
    name: 'Export to Excel',
    type: 'action',
    icon: 'download',
    method: 'exportToExcel'
  }]
}

<ViewRenderer
  view={view}
  onAction={(action, selectedIds) => {
    if (action.id === 'export') {
      exportToExcel(selectedIds)
    }
  }}
/>
```

## Filters

### Built-in Filters
```typescript
filters: [
  { id: 'active', name: 'Active', domain: [['status', '=', 'active']] },
  { id: 'my', name: 'My Records', domain: [['userId', '=', currentUser.id]] }
]
```

### Dynamic Filters
```typescript
onFilter={(domain) => {
  const filtered = applyDomain(data, domain)
  setFilteredData(filtered)
}}
```

## Permissions

Views respect field-level permissions:

```typescript
fields: {
  salary: {
    type: 'float',
    string: 'Salary',
    invisible: !hasPermission('hr.view_salary'),
    readonly: !hasPermission('hr.edit_salary')
  }
}
```

## Responsive Design

All views are mobile-responsive:
- List view becomes card view on mobile
- Kanban view stacks columns
- Form view adjusts layout
- Calendar view shows agenda on small screens

## Performance

### Virtual Scrolling
Large lists use virtual scrolling for performance

### Lazy Loading
Relations are loaded on-demand

### Caching
View definitions are cached in memory

### Batch Operations
Bulk updates use optimized queries

## Examples

See `/views/base/` for complete examples of all view types for base models.