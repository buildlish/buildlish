import type { ValidationIssue } from './types'
import { ModelResolver } from './ModelResolver'

const VALID_VIEW_TYPES = new Set([
  'list', 'form', 'modal', 'search', 'dashboard', 'report',
  'kanban', 'board',
  'calendar', 'timeline', 'gantt', 'roadmap', 'heatmap',
  'gallery', 'box', 'card', 'map',
  'tree', 'hierarchy', 'org_chart', 'mindmap',
  'activity', 'stream', 'inbox', 'chat', 'thread',
  'pivot', 'graph', 'funnel', 'workload',
  'doc', 'page', 'whiteboard', 'embed',
  'table', 'spreadsheet',
])

export class MenuDefinitionValidator {
  static validate(menus: any[]): ValidationIssue[] {
    const issues: ValidationIssue[] = []
    const seenCodes = new Set<string>()
    this.validateMenuList(menus, '', seenCodes, issues)
    return issues
  }

  private static validateMenuList(
    menus: any[],
    parentPath: string,
    seenCodes: Set<string>,
    issues: ValidationIssue[],
  ): void {
    for (let i = 0; i < menus.length; i++) {
      const menu = menus[i]
      const path = parentPath ? `${parentPath}.children[${i}]` : `menus[${i}]`

      if (!menu.name || typeof menu.name !== 'string' || menu.name.trim() === '') {
        issues.push({ severity: 'error', category: 'menu', path: `${path}.name`, message: 'Menu is missing required "name"' })
      }

      if (!menu.code || typeof menu.code !== 'string' || menu.code.trim() === '') {
        issues.push({ severity: 'error', category: 'menu', path: `${path}.code`, message: 'Menu is missing required "code"' })
      } else if (seenCodes.has(menu.code)) {
        issues.push({ severity: 'error', category: 'menu', path: `${path}.code`, message: `Duplicate menu code: "${menu.code}"` })
      } else {
        seenCodes.add(menu.code)
      }

      if (menu.model) {
        const resolved = ModelResolver.resolve(menu.model)
        if (!resolved) {
          issues.push({ severity: 'warning', category: 'menu', path: `${path}.model`, message: `Menu model "${menu.model}" not found in ModelRegistry` })
        }
      }

      if (menu.view_type && !VALID_VIEW_TYPES.has(menu.view_type)) {
        issues.push({ severity: 'error', category: 'menu', path: `${path}.view_type`, message: `Invalid view_type: "${menu.view_type}"` })
      }

      if (menu.children && Array.isArray(menu.children) && menu.children.length > 0) {
        this.validateMenuList(menu.children, path, seenCodes, issues)
      }
    }
  }
}
