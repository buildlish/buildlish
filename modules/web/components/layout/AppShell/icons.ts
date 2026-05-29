import type React from 'react'
import * as LucideIcons from 'lucide-react'
import { LayoutGrid } from 'lucide-react'

/**
 * Resolve a kebab-case icon name from a manifest to its Lucide component.
 * Falls back to LayoutGrid when the name is empty or unrecognised.
 */
export function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LayoutGrid
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LayoutGrid
}
