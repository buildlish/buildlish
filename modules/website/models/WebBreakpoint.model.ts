import { BaseModel, Model } from '@buildlish/core'

/**
 * WebBreakpoint — a responsive breakpoint that the style panel and renderer key into.
 *
 * The `code` (e.g. 'base', 'sm', 'md', 'lg', 'xl') is the key used inside
 * WebNode.styles / WebClass.styles. Built-in breakpoints are seeded with isSystem=true.
 */
@Model({
  tableName: 'web_breakpoints',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebBreakpoint extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 80 },
    code: { type: 'string', required: true, length: 20 },

    // null minWidth = mobile-first base layer
    minWidth: { type: 'integer' },
    maxWidth: { type: 'integer' },

    sortOrder: { type: 'integer', default: 0 },
    isSystem: { type: 'boolean', default: false },

    icon: { type: 'string', length: 40 },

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
      enumName: 'web_breakpoint_status_enum',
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
    { columns: ['code'] },
    { columns: ['projectId'] },
    { columns: ['sortOrder'] },
    { columns: ['projectId', 'code'], unique: true }
  ]
}
