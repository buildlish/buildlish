import { BaseSkill, type AgentContext, type SkillResult, type MenuSpec } from './BaseSkill'

export class MenuSkill extends BaseSkill {
  readonly name = 'generate_menus'
  readonly description = `Generate Buildlish menu definitions. Menus are hierarchical: top-level groups contain children. Each group has name, code, icon, sequence. Children are leaf menus with model, view_id, view_type. Icons use Lucide icon names in kebab-case. View IDs follow pattern: modelname.list or modelname.form.`

  readonly inputSchema = {
    type: 'object',
    properties: {
      menus: {
        type: 'array',
        description: 'Array of menu definitions. Groups have children array, leaf items have model/view_id/view_type.',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            code: { type: 'string', description: 'Unique menu code, prefixed with module code (e.g., inventory_products)' },
            icon: { type: 'string', description: 'Lucide icon name in kebab-case (e.g., package, layers, settings)' },
            sequence: { type: 'integer' },
            model: { type: 'string', description: 'PascalCase model name for leaf menus' },
            view_id: { type: 'string', description: 'View ID (e.g., product.list)' },
            view_type: { type: 'string', enum: ['list', 'form', 'kanban', 'dashboard'] },
            metadata: { type: 'object' },
            children: { type: 'array', description: 'Child menu items' },
          },
          required: ['name', 'code', 'sequence'],
        },
      },
    },
    required: ['menus'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const menus = input.menus as MenuSpec[]
    const code = this.generateMenuCode(menus)

    return {
      success: true,
      artifacts: [{
        type: 'menu',
        name: 'index.ts',
        filePath: 'menus/index.ts',
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        menus: [...context.menus, ...menus],
      },
      message: `Generated ${menus.length} menu group(s) with ${this.countLeafMenus(menus)} leaf items.`,
    }
  }

  private generateMenuCode(menus: MenuSpec[]): string {
    const lines: string[] = []
    lines.push(`import type { MenuDefinition } from '@buildlish/core'`)
    lines.push('')
    lines.push(`export const menus: MenuDefinition[] = [`)

    for (const menu of menus) {
      this.writeMenuEntry(lines, menu, 1)
    }

    lines.push(`]`)
    lines.push('')
    return lines.join('\n')
  }

  private writeMenuEntry(lines: string[], menu: MenuSpec, indent: number): void {
    const pad = '  '.repeat(indent)
    lines.push(`${pad}{`)
    lines.push(`${pad}  name: '${menu.name}',`)
    lines.push(`${pad}  code: '${menu.code}',`)
    if (menu.icon) lines.push(`${pad}  icon: '${menu.icon}',`)
    lines.push(`${pad}  sequence: ${menu.sequence},`)
    if (menu.model) lines.push(`${pad}  model: '${menu.model}',`)
    if (menu.view_id) lines.push(`${pad}  view_id: '${menu.view_id}',`)
    if (menu.view_type) lines.push(`${pad}  view_type: '${menu.view_type}',`)
    if (menu.metadata) lines.push(`${pad}  metadata: ${JSON.stringify(menu.metadata)},`)

    if (menu.children?.length) {
      lines.push(`${pad}  children: [`)
      for (const child of menu.children) {
        this.writeMenuEntry(lines, child, indent + 2)
      }
      lines.push(`${pad}  ],`)
    }

    lines.push(`${pad}},`)
  }

  private countLeafMenus(menus: MenuSpec[]): number {
    let count = 0
    for (const m of menus) {
      if (m.children?.length) {
        count += this.countLeafMenus(m.children)
      } else {
        count++
      }
    }
    return count
  }
}
