import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

export class I18nSkill extends BaseSkill {
  readonly name = 'generate_i18n'
  readonly description = `Generate translation files (i18n) for a Buildlish module. Creates en_US.ts and optionally ar_SA.ts. Translation keys follow the convention: 'module.category.key' — e.g., 'crm.menu.leads', 'crm.field.lead_name', 'crm.status.new'. Categories: menu (navigation), field (form/list labels), status (enum values), action (button labels), message (user-facing messages). You can provide explicit translations OR set autoGenerate: true to build translations from the current context (model fields, menus, enum values).`

  readonly inputSchema = {
    type: 'object',
    properties: {
      moduleCode: { type: 'string', description: 'Module code used as prefix in translation keys (e.g., "crm")' },
      translations: {
        type: 'object',
        description: 'English translations as { key: value } object. Keys follow module.category.name pattern. If omitted and autoGenerate is true, translations are built from context.',
      },
      arabicTranslations: {
        type: 'object',
        description: 'Optional Arabic translations as { key: value }. If omitted, a placeholder ar_SA file is generated.',
      },
      autoGenerate: {
        type: 'boolean',
        description: 'If true, auto-generate translation keys from models, menus, and views in context. Default: false.',
        default: false,
      },
    },
    required: ['moduleCode'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { moduleCode } = input

    // Build translations: either from explicit input or auto-generated from context
    let translations: Record<string, string>
    if (input.autoGenerate || (!input.translations || Object.keys(input.translations).length === 0)) {
      translations = this.autoGenerateTranslations(moduleCode, context)
      // Merge any explicit translations on top
      if (input.translations) {
        Object.assign(translations, input.translations)
      }
    } else {
      translations = input.translations
    }

    const arabicTranslations: Record<string, string> = input.arabicTranslations || this.generateArabicPlaceholders(translations)

    // Generate files
    const enCode = this.generateI18nFile(translations)
    const arCode = this.generateI18nFile(arabicTranslations)

    const artifacts = [
      {
        type: 'i18n',
        name: 'en_US.ts',
        filePath: 'i18n/en_US.ts',
        content: enCode,
        language: 'typescript',
      },
      {
        type: 'i18n',
        name: 'ar_SA.ts',
        filePath: 'i18n/ar_SA.ts',
        content: arCode,
        language: 'typescript',
      },
    ]

    return {
      success: true,
      artifacts,
      message: `Generated i18n files with ${Object.keys(translations).length} English translation(s) and ${Object.keys(arabicTranslations).length} Arabic translation(s).`,
    }
  }

  /**
   * Auto-generate translation keys from the current AgentContext.
   * Extracts: menu names, model field labels, enum values, action labels.
   */
  private autoGenerateTranslations(moduleCode: string, context: AgentContext): Record<string, string> {
    const t: Record<string, string> = {}
    const mod = moduleCode

    // Menu translations
    const processMenus = (menus: any[], depth = 0) => {
      for (const menu of menus) {
        const key = menu.code ? menu.code.replace(/[^a-z0-9_]/gi, '_') : menu.name.toLowerCase().replace(/\s+/g, '_')
        t[`${mod}.menu.${key}`] = menu.name
        if (menu.children) processMenus(menu.children, depth + 1)
      }
    }
    if (context.menus.length) {
      processMenus(context.menus)
    }

    // Model field translations
    for (const model of context.models) {
      const modelKey = model.className.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '')

      for (const [fieldName, fieldDef] of Object.entries(model.fields as Record<string, any>)) {
        if (['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt'].includes(fieldName)) continue

        // Generate a human-readable label from camelCase field name
        const label = fieldName
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, s => s.toUpperCase())
          .replace(/\bId$/, '')
          .trim()

        t[`${mod}.field.${fieldName}`] = label

        // Enum value translations
        if (fieldDef.type === 'enum' && fieldDef.enum) {
          for (const val of fieldDef.enum) {
            const enumLabel = val
              .replace(/[_-]/g, ' ')
              .replace(/^./, (s: string) => s.toUpperCase())
            t[`${mod}.status.${val}`] = enumLabel
          }
        }
      }
    }

    // Action translations (from context.actions)
    if (context.actions?.length) {
      for (const action of context.actions) {
        t[`${mod}.action.${action.code}`] = action.name
      }
    }

    // View titles
    for (const view of context.views) {
      if (view.name) {
        const viewKey = view.id.replace(/\./g, '_')
        t[`${mod}.view.${viewKey}`] = view.name
      }
    }

    return t
  }

  /**
   * Generate placeholder Arabic translations.
   * Uses the English keys with a TODO marker for untranslated values.
   */
  private generateArabicPlaceholders(english: Record<string, string>): Record<string, string> {
    const ar: Record<string, string> = {}
    for (const [key, value] of Object.entries(english)) {
      ar[key] = value // Placeholder — same as English until translated
    }
    return ar
  }

  private generateI18nFile(translations: Record<string, string>): string {
    const lines: string[] = []
    lines.push(`export default {`)

    // Group by category for readability
    const grouped: Record<string, Array<[string, string]>> = {}
    for (const [key, value] of Object.entries(translations)) {
      const parts = key.split('.')
      const category = parts.length >= 2 ? parts[1] : 'other'
      if (!grouped[category]) grouped[category] = []
      grouped[category].push([key, value])
    }

    const categories = Object.keys(grouped).sort()
    for (let i = 0; i < categories.length; i++) {
      const cat = categories[i]
      const entries = grouped[cat]

      if (i > 0) lines.push('')
      lines.push(`  // ${cat}`)
      for (const [key, value] of entries) {
        const escaped = value.replace(/'/g, "\\'")
        lines.push(`  '${key}': '${escaped}',`)
      }
    }

    lines.push(`}`)
    lines.push('')

    return lines.join('\n')
  }
}
