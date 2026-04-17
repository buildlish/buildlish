import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

export class ManifestSkill extends BaseSkill {
  readonly name = 'generate_manifest'
  readonly description = `Generate a Buildlish module manifest.json. The manifest defines module metadata: name, code, version, description, author, category, dependencies, app launcher config (icon, color, sequence, category, description), and data files to seed.`

  readonly inputSchema = {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Display name (e.g., "Inventory")' },
      code: { type: 'string', description: 'Module code in lowercase (e.g., "inventory")' },
      description: { type: 'string', description: 'Module description' },
      category: { type: 'string', description: 'Category (e.g., "Operations", "Sales", "Tools")' },
      dependencies: { type: 'array', items: { type: 'string' }, description: 'Module codes this depends on' },
      icon: { type: 'string', description: 'Lucide icon name (e.g., "package", "shopping-cart")' },
      color: { type: 'string', description: 'Hex color for app launcher (e.g., "#8b5cf6")' },
      sequence: { type: 'integer', description: 'Sort order in app launcher' },
    },
    required: ['name', 'code', 'description'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const manifest = {
      name: input.name,
      code: input.code,
      version: '1.0.0',
      description: input.description,
      author: 'Buildlish',
      category: input.category || 'Custom',
      system: false,
      moduleClass: `${this.toPascalCase(input.code)}Module`,
      entryPoint: './index.ts',
      dependencies: input.dependencies || ['base'],
      app: {
        icon: input.icon || 'box',
        color: input.color || '#6366f1',
        sequence: input.sequence || 20,
        category: input.category || 'Custom',
        description: input.description,
      },
      data: [] as string[],
    }

    const content = JSON.stringify(manifest, null, 2) + '\n'

    return {
      success: true,
      artifacts: [{
        type: 'manifest',
        name: 'manifest.json',
        filePath: 'manifest.json',
        content,
        language: 'json',
      }],
      contextUpdates: {
        projectCode: input.code,
      },
      message: `Generated manifest.json for module "${input.name}" (${input.code}).`,
    }
  }

  private toPascalCase(str: string): string {
    return str.replace(/(^|[-_])(\w)/g, (_, __, c) => c.toUpperCase())
  }
}
