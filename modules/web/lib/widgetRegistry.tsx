import React from 'react'

/**
 * Widget Registry — Auto-discovers widgets from ALL modules.
 *
 * Convention:
 *   modules/<module>/components/widgets/<widget_name>.tsx
 *   → export default YourComponent
 *   → filename becomes the widget name
 *
 * In view definitions:
 *   { type: 'char', widget: 'website_link', string: 'Website URL' }
 *
 * No manual registration needed. Just create the file in your module
 * and it's automatically available everywhere.
 */

export interface WidgetProps {
  name: string
  label: string
  required?: boolean
  readonly?: boolean
  value?: any
  onChange?: (val: any) => void
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
  token?: string
  [key: string]: any
}

type WidgetComponent = React.ComponentType<WidgetProps>

const _registry = new Map<string, WidgetComponent>()

// ── Auto-discover widgets from all modules ──
// Glob pattern: modules/*/components/widgets/*.tsx (relative to this file → ../../)
const widgetModules = import.meta.glob<{ default: WidgetComponent }>(
  '../../*/components/widgets/*.tsx',
  { eager: true }
)

for (const [path, mod] of Object.entries(widgetModules)) {
  // Extract widget name from filename: ../../website/components/widgets/website_link.tsx → "website_link"
  const match = path.match(/\/([^/]+)\.tsx$/)
  if (match && mod.default) {
    _registry.set(match[1], mod.default)
  }
}

/** Register a custom widget (for programmatic use) */
export function registerWidget(name: string, component: WidgetComponent): void {
  _registry.set(name, component)
}

/** Look up a registered widget by name */
export function getWidget(name: string): WidgetComponent | undefined {
  return _registry.get(name)
}

/** Check if a widget is registered */
export function hasWidget(name: string): boolean {
  return _registry.has(name)
}
