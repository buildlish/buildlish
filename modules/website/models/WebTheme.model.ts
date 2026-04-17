import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'web_themes',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebTheme extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    description: { type: 'text' },

    colors: { type: 'jsonb' },
    fonts: { type: 'jsonb' },

    headerLayout: {
      type: 'enum',
      enumName: 'web_theme_header_layout_enum',
      enum: ['centered', 'left', 'right', 'transparent'],
      default: 'left'
    },

    footerLayout: {
      type: 'enum',
      enumName: 'web_theme_footer_layout_enum',
      enum: ['simple', 'columns', 'minimal'],
      default: 'simple'
    },

    customCss: { type: 'text' },
    logoUrl: { type: 'string' },
    faviconUrl: { type: 'string' },
    isDefault: { type: 'boolean', default: false },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'SET NULL' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_theme_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['status'] },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['isDefault'] }
  ]

  // ── Business Methods ──

  /** Get themes available for a project (project-scoped + global/shared) */
  static async getAvailableThemes(projectId: string): Promise<any[]> {
    const allThemes = await this.findAll({
      where: { status: 'active' },
      orderBy: ['name']
    })
    // Return themes that belong to this project or are global (no projectId)
    return allThemes.filter(
      (t: any) => !t.projectId || t.projectId === projectId
    )
  }
}
