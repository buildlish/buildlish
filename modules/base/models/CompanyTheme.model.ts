import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'company_themes',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  ai: {
    description: 'Company-level theme and branding configuration. Each company can have its own colors, logo, typography, and visual identity that overrides the system default.',
    module: 'base',
    nameField: 'name',
    summaryFields: ['name', 'companyId', 'isActive', 'primaryColor', 'mode'],
    fields: {
      name: { description: 'Theme name', role: 'name' },
      companyId: { description: 'Company this theme belongs to', role: 'reference' },
      isActive: { description: 'Whether this is the active theme for the company', role: 'status' },
      primaryColor: { description: 'Primary brand color in HSL format', role: 'category' },
    },
  },
})
export class CompanyTheme extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 100 },
    // Optional — null = platform-default theme available to every
    // company under the tenant. Companies can override by creating
    // their own theme record with companyId set. Active filtering
    // (deactivateOtherThemes) is scoped per-company so a company's
    // active theme never collides with the platform default.
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    isActive: { type: 'boolean', default: false },

    // Mode
    mode: {
      type: 'enum',
      enumName: 'company_theme_mode_enum',
      enum: ['light', 'dark', 'system'],
      default: 'light',
    },

    // Brand assets
    logoUrl: { type: 'text' },
    logoDarkUrl: { type: 'text' },
    faviconUrl: { type: 'text' },
    logoWidth: { type: 'integer', default: 120 },
    logoHeight: { type: 'integer', default: 32 },

    // Core colors (HSL format: "271 76% 40%")
    primaryColor: { type: 'string', length: 50, default: '271 76% 40%' },
    primaryForeground: { type: 'string', length: 50, default: '0 0% 100%' },
    secondaryColor: { type: 'string', length: 50 },
    secondaryForeground: { type: 'string', length: 50 },
    accentColor: { type: 'string', length: 50 },
    accentForeground: { type: 'string', length: 50 },

    // Semantic colors
    successColor: { type: 'string', length: 50 },
    warningColor: { type: 'string', length: 50 },
    destructiveColor: { type: 'string', length: 50 },
    infoColor: { type: 'string', length: 50 },

    // Backgrounds & borders
    backgroundColor: { type: 'string', length: 50 },
    foregroundColor: { type: 'string', length: 50 },
    cardColor: { type: 'string', length: 50 },
    borderColor: { type: 'string', length: 50 },
    mutedColor: { type: 'string', length: 50 },
    mutedForeground: { type: 'string', length: 50 },

    // Sidebar
    sidebarBackground: { type: 'string', length: 50 },
    sidebarForeground: { type: 'string', length: 50 },
    sidebarPrimary: { type: 'string', length: 50 },
    sidebarAccent: { type: 'string', length: 50 },
    sidebarBorder: { type: 'string', length: 50 },

    // Chart palette (5 colors)
    chartColors: { type: 'jsonb' },

    // Typography
    fontFamily: { type: 'string', length: 200, default: '"Inter", ui-sans-serif, system-ui, sans-serif' },
    headingFont: { type: 'string', length: 200 },
    monoFont: { type: 'string', length: 200 },
    fontSize: { type: 'string', length: 20, default: '14px' },

    // Spacing & shape
    borderRadius: { type: 'string', length: 20, default: '0.5rem' },
    headerHeight: { type: 'string', length: 20, default: '3rem' },
    sidebarWidth: { type: 'string', length: 20, default: '14rem' },

    // Custom CSS override
    customCss: { type: 'text' },

    // Full theme JSON (complete FullTheme object for advanced use)
    themeJson: { type: 'jsonb' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['isActive'] },
    { columns: ['companyId', 'isActive'], unique: false },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  // When a theme is set to active, deactivate other themes for the same company
  static async beforeCreate(data: Record<string, any>): Promise<Record<string, any>> {
    if (data.isActive) {
      await this.deactivateOtherThemes(data.companyId)
    }
    return data
  }

  static async beforeUpdate(_id: string, data: Record<string, any>): Promise<Record<string, any>> {
    if (data.isActive) {
      // Get the current record to know the companyId
      const current = await this.findById(_id) as any
      if (current) {
        await this.deactivateOtherThemes(current.companyId || current.company_id, _id)
      }
    }
    return data
  }

  private static async deactivateOtherThemes(companyId: string, excludeId?: string): Promise<void> {
    if (!companyId) return
    const activeThemes: any[] = await this.findAll({
      where: { companyId, isActive: true },
    })
    for (const theme of activeThemes) {
      if (excludeId && theme.id === excludeId) continue
      await this.update(theme.id, { isActive: false })
    }
  }
}
