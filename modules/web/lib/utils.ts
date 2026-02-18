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
  // If already lowercase (e.g. 'companies'), assume it's already the table name
  if (relation === relation.toLowerCase()) return relation

  const name = relation.toLowerCase()
  // Simple English pluralization rules
  if (name.endsWith('y') && !name.endsWith('ay') && !name.endsWith('ey') && !name.endsWith('oy') && !name.endsWith('uy')) {
    return name.slice(0, -1) + 'ies'
  }
  if (name.endsWith('s') || name.endsWith('x') || name.endsWith('z') || name.endsWith('ch') || name.endsWith('sh')) {
    return name + 'es'
  }
  return name + 's'
}
