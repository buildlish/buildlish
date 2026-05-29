import { BaseModel, Model } from '@buildlish/core'

/**
 * WebPreviewSession — a Studio user's live-edit session bound to a sandbox.
 *
 * One session = one editing user looking at one page. Multiple sessions can
 * share a sandbox (the same project). Studio uses sessions to scope hot reloads
 * and authorship in concurrent editing.
 */
@Model({
  tableName: 'web_preview_sessions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebPreviewSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    sandboxId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_sandboxes', field: 'id', onDelete: 'CASCADE' }
    },

    pageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_preview_session_status_enum',
      enum: ['active', 'idle', 'closed'],
      default: 'active'
    },

    userId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
    },

    // For broadcasting hot-reload diffs back to this user (websocket channel)
    channelId: { type: 'string', length: 120 },

    lastActivityAt: { type: 'timestamptz' },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    sandbox: { type: 'belongsTo', model: 'WebSandbox', foreignKey: 'sandboxId' },
    page: { type: 'belongsTo', model: 'WebPage', foreignKey: 'pageId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['sandboxId'] },
    { columns: ['pageId'] },
    { columns: ['userId'] },
    { columns: ['projectId'] },
    { columns: ['status'] }
  ]
}
