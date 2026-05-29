import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { getTableNameForClass, isKnownTableName } from "./modelRegistry"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Convert a model identifier into the API endpoint segment.
 *
 * Resolution order:
 *   1. If the registry has loaded and the input matches a known class
 *      name (e.g. 'PaymentTerm'), return its registered table name
 *      ('acc_payment_terms'). This is the only branch that handles
 *      prefixed-table modules (acc_*, hr_*, ops_*, crm_*) correctly.
 *   2. If the input is already a known table name, pass it through.
 *   3. Pre-registry fallback: legacy PascalCase→snake_case + pluralize
 *      heuristic. Kept so calls fired before bootstrap completes (or
 *      against models not yet registered) still resolve to *something*
 *      — the heuristic is still wrong for prefixed tables, but it was
 *      the prior behaviour and we don't want to regress non-prefixed
 *      ones while the registry is loading.
 */
export function modelToEndpoint(relation: string): string {
  if (!relation) return relation

  const fromRegistry = getTableNameForClass(relation)
  if (fromRegistry) return fromRegistry

  if (isKnownTableName(relation)) return relation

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
