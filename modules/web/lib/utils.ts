import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Converts a model class name (e.g. 'Company') to its API endpoint path
 * (e.g. 'companies'). Handles simple English pluralization.
 * If already lowercase, returns as-is (assumes it's already a table name).
 */
export function modelToEndpoint(relation: string): string {
  if (!relation) return relation

  // Handle dot notation (e.g. 'crm.lead' → 'crm_lead') then pluralize
  if (relation.includes('.')) {
    const base = relation.replace(/\./g, '_')
    return pluralize(base)
  }

  // If already lowercase with underscores (e.g. 'companies', 'sales_orders'), assume it's already a table name
  if (relation === relation.toLowerCase()) return relation

  // Convert PascalCase to snake_case first (e.g. SalesOrder → sales_order)
  const name = relation
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/^_/, '')

  return pluralize(name)
}

function pluralize(name: string): string {
  if (name.endsWith('y') && !name.endsWith('ay') && !name.endsWith('ey') && !name.endsWith('oy') && !name.endsWith('uy')) {
    return name.slice(0, -1) + 'ies'
  }
  if (name.endsWith('s') || name.endsWith('x') || name.endsWith('z') || name.endsWith('ch') || name.endsWith('sh')) {
    return name + 'es'
  }
  return name + 's'
}
