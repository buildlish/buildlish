import { BaseModel, Model, ModelRegistry } from '@buildlish/core'

@Model({
  tableName: 'web_projects',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: false
})
export class WebProject extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    slug: { type: 'string', required: true, unique: true, length: 200 },
    description: { type: 'text' },

    status: {
      type: 'enum',
      enumName: 'web_project_status_enum',
      enum: ['active', 'inactive', 'archived'],
      default: 'active'
    },

    defaultThemeId: {
      type: 'uuid',
      reference: { table: 'web_themes', field: 'id', onDelete: 'SET NULL' }
    },

    homepageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'SET NULL' }
    },

    defaultHeaderNavId: {
      type: 'uuid',
      reference: { table: 'web_navigations', field: 'id', onDelete: 'SET NULL' }
    },

    defaultFooterNavId: {
      type: 'uuid',
      reference: { table: 'web_navigations', field: 'id', onDelete: 'SET NULL' }
    },

    logoUrl: { type: 'string' },
    faviconUrl: { type: 'string' },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    websiteUrl: { type: 'string', length: 500 },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    defaultTheme: { type: 'belongsTo', model: 'WebTheme', foreignKey: 'defaultThemeId' },
    homepage: { type: 'belongsTo', model: 'WebPage', foreignKey: 'homepageId' },
    defaultHeaderNav: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'defaultHeaderNavId' },
    defaultFooterNav: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'defaultFooterNavId' },
    pages: { type: 'hasMany', model: 'WebPage', foreignKey: 'projectId' },
    domains: { type: 'hasMany', model: 'WebDomain', foreignKey: 'projectId' },
    navigations: { type: 'hasMany', model: 'WebNavigation', foreignKey: 'projectId' },
  }

  static indexes = [
    { columns: ['slug'], unique: true },
    { columns: ['status'] },
    { columns: ['companyId'] }
  ]

  // ── Business Methods ──

  /** Get the base URL for the website renderer from env */
  static getWebsiteBaseUrl(): string {
    return process.env.WEBSITE_URL || 'http://localhost:4000'
  }

  /**
   * Compute the website URL for a project.
   * In production: uses the project's first active domain.
   * In development: uses WEBSITE_URL env var (default http://localhost:4000).
   */
  static async computeWebsiteUrl(projectId: string): Promise<string> {
    // Try to find an active domain for this project
    const DomainModel = ModelRegistry.getAllModels().get('web_domains')
    if (DomainModel) {
      const domains = await (DomainModel as any).findAll({
        where: { projectId, isActive: true },
        limit: 1
      })
      if (domains.length && (domains[0] as any).domain) {
        const d = (domains[0] as any)
        const protocol = d.sslEnabled ? 'https' : 'http'
        return `${protocol}://${d.domain}`
      }
    }
    // Fallback to env-based URL
    return this.getWebsiteBaseUrl()
  }

  /** Update the websiteUrl field on a project (call after create/update) */
  static async refreshWebsiteUrl(projectId: string): Promise<string> {
    const url = await this.computeWebsiteUrl(projectId)
    await this.update(projectId, { websiteUrl: url })
    return url
  }

  /** Resolve which project a domain maps to */
  static async getByDomain(domain: string): Promise<any | null> {
    const DomainModel = ModelRegistry.getAllModels().get('web_domains')
    if (!DomainModel) return null
    const domains = await (DomainModel as any).findAll({
      where: { domain, isActive: true },
      limit: 1
    })
    if (!domains.length || !domains[0].projectId) return null
    return this.findById(domains[0].projectId)
  }

  /** Get all published pages for a project */
  static async getPublishedPages(projectId: string): Promise<any[]> {
    const PageModel = ModelRegistry.getAllModels().get('web_pages')
    if (!PageModel) return []
    return (PageModel as any).findAll({
      where: { projectId, status: 'published' },
      orderBy: ['sortOrder', 'name']
    })
  }

  /** Resolve the active theme for a project (explicit default, or first active) */
  static async getDefaultTheme(projectId: string): Promise<any | null> {
    const project = await this.findById(projectId)
    if (!project) return null
    const ThemeModel = ModelRegistry.getAllModels().get('web_themes')
    if (!ThemeModel) return null

    // Explicit default theme
    if ((project as any).defaultThemeId) {
      return (ThemeModel as any).findById((project as any).defaultThemeId)
    }

    // Fallback: project-scoped theme marked isDefault, or global default
    const themes = await (ThemeModel as any).findAll({
      where: { status: 'active', isDefault: true },
      limit: 1
    })
    return themes[0] || null
  }

  /** Resolve the homepage for a project */
  static async getHomepage(projectId: string): Promise<any | null> {
    const project = await this.findById(projectId)
    if (!project) return null
    const PageModel = ModelRegistry.getAllModels().get('web_pages')
    if (!PageModel) return null

    // Explicit homepage
    if ((project as any).homepageId) {
      return (PageModel as any).findById((project as any).homepageId)
    }

    // Fallback: first published page with isHomepage=true in this project
    const pages = await (PageModel as any).findAll({
      where: { projectId, isHomepage: true, status: 'published' },
      limit: 1
    })
    return pages[0] || null
  }
}
