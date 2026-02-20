---
sidebar_position: 4
---

# Widgets & Field Components

Widgets are React components that render individual fields in form and list views. Tedred ERP includes 24 built-in field components and supports custom widgets via a registry.

## Built-in Field Components

| Component | Field Types | Description |
| --------- | ----------- | ----------- |
| `StringField` | `string`, `char`, `varchar`, `email`, `url`, `phone`, `slug` | Single-line text input |
| `TextField` | `text` | Multi-line textarea |
| `IntegerField` | `integer`, `number`, `smallint`, `bigint`, `serial` | Whole number input |
| `FloatField` | `float`, `double`, `decimal`, `money` | Decimal number input |
| `BooleanField` | `boolean` | Checkbox/switch toggle |
| `DateField` | `date` | Date picker (calendar popup) |
| `TimeField` | `time` | Time picker |
| `DateTimeField` | `datetime`, `timestamp`, `timestamptz` | Combined date + time picker |
| `SelectionField` | `enum`, `selection` | Dropdown select from predefined options |
| `Many2OneField` | `many2one` | Searchable dropdown that fetches from a related model |
| `Many2ManyField` | `many2many` | Multi-select for many-to-many relationships |
| `One2ManyField` | `one2many` | Inline editable table for child records |
| `FileField` | `file`, `image`, `binary`, `bytea` | File upload with drag-and-drop |
| `PasswordField` | `password` | Masked password input with show/hide toggle |
| `RatingField` | `rating` | Star rating input |
| `PageBuilderField` | `pagebuilder` | Drag-and-drop page builder (Webflow-style) |
| `JsonField` | `json`, `jsonb` | JSON editor with syntax highlighting |
| `ColorField` | `color` | Color picker |
| `TagsField` | `array` | Tag input for array fields |
| `MonthPickerField` | `month` | Month/year picker |
| `ComboboxField` | `combobox` | Searchable combobox with custom options |
| `SliderField` | `slider`, `range` | Range slider input |
| `ProgressField` | `progress` | Progress bar display |
| `ToggleField` | `toggle` | Toggle button |

## Field Component Props

Every field component receives the same base props:

```typescript
interface FieldProps {
  name: string           // Field name (key in form data)
  label: string          // Display label
  required?: boolean     // Whether the field is required
  value: any             // Current field value
  onChange: (value: any) => void  // Value change handler
  readonly?: boolean     // Disable editing
  fieldDef: FieldDefinition      // Full field definition from the view
  formData?: Record<string, any> // Current form state (for dependent fields)
}
```

## Widget Override

You can override which component renders a field by setting the `widget` property in the view definition:

```typescript
// In your view definition
fields: {
  status: { type: 'enum', string: 'Status', widget: 'badge' },
  content: { type: 'text', string: 'Page Content', widget: 'page_builder' },
  websiteUrl: { type: 'string', string: 'Website', widget: 'website_link' },
}
```

The `widget` value is resolved through the widget registry.

## Custom Widgets

### Creating a Custom Widget

Place your widget in the module's `components/widgets/` directory. The filename becomes the widget name.

```
modules/website/components/widgets/
└── website_link.tsx    → widget name: "website_link"
```

```typescript
// modules/website/components/widgets/website_link.tsx
import React from 'react'

interface Props {
  name: string
  label: string
  value: any
  onChange: (value: any) => void
  readonly?: boolean
  fieldDef: any
  formData?: Record<string, any>
}

export default function WebsiteLinkWidget({ name, label, value, onChange, readonly }: Props) {
  if (readonly && value) {
    return (
      <a href={value} target="_blank" rel="noopener noreferrer"
         className="text-blue-600 hover:underline">
        {value}
      </a>
    )
  }

  return (
    <input
      type="url"
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={`Enter ${label}`}
      className="w-full rounded-md border px-3 py-2"
    />
  )
}
```

### Widget Registry

The widget registry auto-discovers widgets using Vite's `import.meta.glob`:

```typescript
const widgetModules = import.meta.glob<{ default: React.ComponentType<any> }>(
  '../../*/components/widgets/*.tsx',
  { eager: true }
)
```

This scans `modules/*/components/widgets/*.tsx` at build time. The filename (without extension) becomes the widget name:

- `modules/website/components/widgets/website_link.tsx` → `"website_link"`
- `modules/mail/components/widgets/email_composer.tsx` → `"email_composer"`

No manual registration is needed.

### Using a Custom Widget

Reference your widget by name in any view definition:

```typescript
// In a view definition
fields: {
  websiteUrl: {
    type: 'string',
    string: 'Website',
    widget: 'website_link',    // Matches the filename
  },
}
```

## Page Registry

For full-page custom components (not just field widgets), use the page registry:

```typescript
// modules/web/lib/pageRegistry.tsx
const pageModules = import.meta.glob<{ default: React.ComponentType<any> }>(
  '../../*/components/pages/*.tsx',
  { eager: true }
)
```

This auto-discovers from `modules/*/components/pages/*.tsx` and can be referenced as custom views or pages.

## Special Widgets

### Chatter Widget

The chatter widget adds messaging and activity tracking to any form. It is not a field component but a special composite widget:

```typescript
fields: {
  chatter: { widget: 'chatter' },
}

layout: {
  footer: [
    { fields: ['chatter'] }
  ],
}
```

Features:
- Threaded messages with user avatars
- Activity scheduling (calls, meetings, tasks)
- File attachments
- Follower management

### Translation Editor

Fields with `translate: true` automatically show a globe icon. Clicking it opens the Translation Editor dialog:

- Displays all available languages
- Shows RTL text input for RTL languages (Arabic, Hebrew)
- Saves all translations at once via the `fieldName__translations` virtual field

### Action Toolbar

The `ActionToolbar` component renders toolbar actions defined in form views. It handles:
- Visibility conditions (domain-based show/hide)
- Confirmation dialogs
- Server action execution
- Loading states

## Field Type Resolution

The `ViewRenderer` resolves which component to use for each field:

1. **Check `widget` property** -- if set, look up in widget registry
2. **Check field `type`** -- map to the corresponding built-in component
3. **Fallback** -- render as `StringField`

```
widget: 'page_builder'  →  PageBuilderField (from registry)
type: 'many2one'         →  Many2OneField (built-in)
type: 'decimal'          →  FloatField (built-in)
type: 'unknown'          →  StringField (fallback)
```
