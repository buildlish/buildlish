import type { FilterGroup } from '@/types/view.types'

/**
 * Build domain array from selected predefined filter + auto-filter values.
 * Returns domain array to pass as ?domain= query param, or null if no filters active.
 */
export function buildFilterDomain(
  definition: any,
  selectedFilter: string,
  autoFilterValues: Record<string, string>
): any[] | null {
  const domains: any[] = []

  // Predefined filter
  if (selectedFilter && selectedFilter !== 'all') {
    const filter = definition.filters?.find((f: any) => f.id === selectedFilter)
    if (filter?.domain && filter.domain.length > 0) {
      domains.push(...filter.domain)
    }
  }

  // Auto-filter values
  for (const [field, value] of Object.entries(autoFilterValues)) {
    if (!value || value === '__all__') continue
    if (value === '__true__') {
      domains.push([field, '=', true])
    } else if (value === '__false__') {
      domains.push([field, '=', false])
    } else {
      domains.push([field, '=', value])
    }
  }

  return domains.length > 0 ? domains : null
}

/**
 * Convert a FilterGroup (from the advanced filter modal) into a domain expression.
 * Supports recursive AND/OR nesting.
 */
export function buildAdvancedDomain(group: FilterGroup): any | null {
  const parts: any[] = []

  // Convert conditions to domain tuples
  for (const condition of group.conditions) {
    if (!condition.field) continue
    const op = condition.operator

    if (op === 'is null') {
      parts.push([condition.field, '=', null])
    } else if (op === 'is not null') {
      parts.push([condition.field, '!=', null])
    } else {
      // Skip if no value provided (unless nullary)
      if (condition.value === '' || condition.value === undefined) continue
      parts.push([condition.field, op, condition.value])
    }
  }

  // Convert sub-groups recursively
  for (const subGroup of group.groups) {
    const subDomain = buildAdvancedDomain(subGroup)
    if (subDomain) parts.push(subDomain)
  }

  if (parts.length === 0) return null

  // If only one part, return it directly
  if (parts.length === 1) return parts[0]

  // Wrap in AND/OR object
  if (group.operator === 'OR') {
    return { OR: parts }
  }
  // AND — flatten into array (default behavior)
  return { AND: parts }
}

/**
 * Merge basic and advanced domains into a single domain.
 * Both are AND-combined.
 */
export function mergeDomains(
  basic: any[] | null,
  advanced: any | null
): any[] | null {
  if (!basic && !advanced) return null
  if (!advanced) return basic
  if (!basic) {
    // Unwrap AND wrapper into flat array if possible
    if (advanced.AND) return advanced.AND
    return [advanced]
  }

  // Both exist — combine
  const result = [...basic]
  if (advanced.AND) {
    result.push(...advanced.AND)
  } else {
    result.push(advanced)
  }
  return result
}
