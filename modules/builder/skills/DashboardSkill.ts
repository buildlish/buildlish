import { BaseSkill, type AgentContext, type SkillResult, type ViewSpec } from './BaseSkill'

export class DashboardSkill extends BaseSkill {
  readonly name = 'generate_dashboard'
  readonly description = `Generate a dashboard view for a Buildlish module. Dashboards display KPI metrics, charts, and data lists. Widget types: 'metric' (single number KPI with icon), 'chart' (donut, bar, line, pie charts grouped by a field), 'list' (table of top records). Each widget has: id, type, model (PascalCase class name), title, measure ({field, fn: count|sum|avg|min|max}), format (integer|decimal|currency|percent), icon (Lucide PascalCase), colspan (1-12 grid), rowspan, groupBy (for charts), chartType (donut|bar|line|pie), domain (filter), fields (for list widgets), limit, orderBy.`

  readonly inputSchema = {
    type: 'object',
    properties: {
      moduleCode: { type: 'string', description: 'Module code (e.g., "inventory")' },
      primaryModel: { type: 'string', description: 'PascalCase class name of the main model for the dashboard (e.g., "InvProduct")' },
      name: { type: 'string', description: 'Dashboard title (e.g., "Inventory Dashboard")' },
      widgets: {
        type: 'array',
        description: 'Array of dashboard widgets',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Unique widget ID (e.g., "total_products")' },
            type: { type: 'string', enum: ['metric', 'chart', 'list'], description: 'Widget type' },
            model: { type: 'string', description: 'PascalCase model class name this widget queries' },
            title: { type: 'string', description: 'Widget display title' },
            measure: { type: 'object', description: '{ field: string, fn: "count"|"sum"|"avg"|"min"|"max" }' },
            format: { type: 'string', description: 'Number format: integer, decimal, currency, percent' },
            icon: { type: 'string', description: 'Lucide icon name in PascalCase (e.g., "Package", "DollarSign")' },
            colspan: { type: 'integer', description: 'Grid columns (1-12). Metrics: 3, Charts: 4-6, Lists: 12' },
            rowspan: { type: 'integer', description: 'Grid rows. Lists: 2' },
            chartType: { type: 'string', enum: ['donut', 'bar', 'line', 'pie'], description: 'Chart type (for chart widgets)' },
            groupBy: { type: 'string', description: 'Field to group by (for chart widgets)' },
            domain: { type: 'array', description: 'Filter domain (e.g., [["status", "=", "active"]])' },
            fields: { type: 'array', items: { type: 'string' }, description: 'Fields to display (for list widgets)' },
            limit: { type: 'integer', description: 'Max records (for list widgets)' },
            orderBy: { type: 'array', items: { type: 'string' }, description: 'Sort order (for list widgets). Prefix - for DESC.' },
          },
          required: ['id', 'type', 'model', 'title'],
        },
      },
    },
    required: ['moduleCode', 'primaryModel', 'widgets'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { moduleCode, primaryModel, widgets } = input
    const dashboardName = input.name || `${moduleCode} Dashboard`

    // Validate
    const errors = this.validate(input, context)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Dashboard validation failed:\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    // Auto-fix widgets
    for (const w of widgets) {
      if (!w.colspan) {
        if (w.type === 'metric') w.colspan = 3
        else if (w.type === 'chart') w.colspan = 4
        else if (w.type === 'list') w.colspan = 12
      }
      if (w.type === 'list' && !w.rowspan) w.rowspan = 2
      if (w.type === 'metric' && !w.measure) w.measure = { field: 'id', fn: 'count' }
      if (w.type === 'metric' && !w.format) w.format = 'integer'
      if (w.type === 'chart' && !w.chartType) w.chartType = 'donut'
      if (w.type === 'chart' && !w.measure) w.measure = { field: 'id', fn: 'count' }
    }

    const dashboardId = `${moduleCode}.dashboard`
    const code = this.generateDashboardCode(moduleCode, primaryModel, dashboardName, dashboardId, widgets)

    const viewSpec: ViewSpec = {
      id: dashboardId,
      name: dashboardName,
      model: primaryModel,
      type: 'dashboard',
      module: moduleCode,
      is_default: false,
      definition: { widgets },
    }

    return {
      success: true,
      artifacts: [{
        type: 'view',
        name: 'dashboard.views.ts',
        filePath: 'views/dashboard.views.ts',
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        views: [...context.views, viewSpec],
      },
      message: `Generated dashboard with ${widgets.length} widget(s) for ${moduleCode}.`,
    }
  }

  private validate(input: Record<string, any>, _context: AgentContext): string[] {
    const errors: string[] = []

    if (!input.moduleCode) errors.push('- moduleCode is required')
    if (!input.primaryModel) errors.push('- primaryModel is required (PascalCase class name)')
    if (!input.widgets || !Array.isArray(input.widgets) || input.widgets.length === 0) {
      errors.push('- widgets must be a non-empty array')
      return errors
    }

    const ids = new Set<string>()
    for (let i = 0; i < input.widgets.length; i++) {
      const w = input.widgets[i]
      if (!w.id) errors.push(`- Widget ${i}: missing "id"`)
      if (!w.type || !['metric', 'chart', 'list'].includes(w.type)) {
        errors.push(`- Widget ${i}: type must be "metric", "chart", or "list"`)
      }
      if (!w.model) errors.push(`- Widget ${i}: missing "model" (PascalCase class name)`)
      if (!w.title) errors.push(`- Widget ${i}: missing "title"`)

      if (w.type === 'chart' && !w.groupBy) {
        errors.push(`- Widget ${i} (chart): missing "groupBy" field`)
      }
      if (w.type === 'list' && (!w.fields || !w.fields.length)) {
        errors.push(`- Widget ${i} (list): missing "fields" array`)
      }

      if (w.id && ids.has(w.id)) {
        errors.push(`- Duplicate widget id "${w.id}"`)
      }
      if (w.id) ids.add(w.id)
    }

    return errors
  }

  private generateDashboardCode(
    moduleCode: string,
    primaryModel: string,
    dashboardName: string,
    dashboardId: string,
    widgets: any[]
  ): string {
    const varName = `${moduleCode}DashboardViews`
    const lines: string[] = []

    lines.push(`export const ${varName} = [`)
    lines.push(`  {`)
    lines.push(`    id: '${dashboardId}',`)
    lines.push(`    name: '${dashboardName}',`)
    lines.push(`    model: '${primaryModel}',`)
    lines.push(`    type: 'dashboard',`)
    lines.push(`    module: '${moduleCode}',`)
    lines.push(`    is_default: false,`)
    lines.push(`    definition: {`)
    lines.push(`      id: '${dashboardId}',`)
    lines.push(`      name: '${dashboardName}',`)
    lines.push(`      type: 'dashboard',`)
    lines.push(`      model: '${primaryModel}',`)
    lines.push(`      widgets: [`)

    for (const w of widgets) {
      lines.push(`        {`)
      lines.push(`          id: '${w.id}',`)
      lines.push(`          type: '${w.type}',`)
      lines.push(`          model: '${w.model}',`)
      lines.push(`          title: '${w.title}',`)

      if (w.measure) lines.push(`          measure: ${JSON.stringify(w.measure)},`)
      if (w.format) lines.push(`          format: '${w.format}',`)
      if (w.icon) lines.push(`          icon: '${w.icon}',`)
      if (w.chartType) lines.push(`          chartType: '${w.chartType}',`)
      if (w.groupBy) lines.push(`          groupBy: '${w.groupBy}',`)
      if (w.domain) lines.push(`          domain: ${JSON.stringify(w.domain)},`)
      if (w.fields) lines.push(`          fields: [${w.fields.map((f: string) => `'${f}'`).join(', ')}],`)
      if (w.limit) lines.push(`          limit: ${w.limit},`)
      if (w.orderBy) lines.push(`          orderBy: [${w.orderBy.map((o: string) => `'${o}'`).join(', ')}],`)
      lines.push(`          colspan: ${w.colspan || 3},`)
      if (w.rowspan) lines.push(`          rowspan: ${w.rowspan},`)

      lines.push(`        },`)
    }

    lines.push(`      ],`)
    lines.push(`    },`)
    lines.push(`  },`)
    lines.push(`]`)
    lines.push('')

    return lines.join('\n')
  }
}
