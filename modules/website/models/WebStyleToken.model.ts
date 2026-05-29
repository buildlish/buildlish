import { BaseModel, Model } from '@buildlish/core'

/**
 * WebStyleToken — a design token (color, spacing, font, shadow, radius, …).
 *
 * Tokens are referenced from WebNode.styles and WebClass.styles via a
 * `{token: '<code>'}` value, so a theme swap rewrites every site that uses it.
 * Tokens belong to a theme (or to a project for theme-agnostic globals).
 */
@Model({
  tableName: 'web_style_tokens',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebStyleToken extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 120 },
    code: { type: 'string', required: true, length: 80 },

    tokenType: {
      type: 'enum',
      enumName: 'web_style_token_type_enum',
      enum: ['color', 'spacing', 'font_family', 'font_size', 'font_weight', 'line_height', 'shadow', 'radius', 'motion', 'opacity', 'z_index'],
      default: 'color'
    },

    // Value shape depends on tokenType:
    //   color    → { light: '#hex', dark: '#hex' }
    //   spacing  → { value: 16, unit: 'px' }
    //   shadow   → { x, y, blur, spread, color }
    //   font_*   → string or array
    value: { type: 'jsonb', required: true },

    description: { type: 'text' },

    themeId: {
      type: 'uuid',
      reference: { table: 'web_themes', field: 'id', onDelete: 'CASCADE' }
    },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_style_token_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    sortOrder: { type: 'integer', default: 0 },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    theme: { type: 'belongsTo', model: 'WebTheme', foreignKey: 'themeId' },
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['tokenType'] },
    { columns: ['themeId'] },
    { columns: ['projectId'] },
    { columns: ['themeId', 'code'], unique: true }
  ]
}
