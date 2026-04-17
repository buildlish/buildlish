import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'builder_conversations',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: false
})
export class BuilderConversation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    title: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    providerId: {
      type: 'uuid',
      reference: { table: 'builder_providers', field: 'id', onDelete: 'SET NULL' }
    },

    projectId: {
      type: 'uuid',
      reference: { table: 'builder_projects', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'builder_conversation_status_enum',
      enum: ['active', 'completed', 'archived', 'failed'],
      default: 'active'
    },

    // Accumulated agent context
    agentContext: { type: 'jsonb' },

    totalTokens: { type: 'integer', default: 0 },
    messageCount: { type: 'integer', default: 0 },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['providerId'] },
    { columns: ['projectId'] },
    { columns: ['status'] },
  ]

  static relations = {
    provider: { type: 'belongsTo', model: 'BuilderProvider', foreignKey: 'providerId' },
    project: { type: 'belongsTo', model: 'BuilderProject', foreignKey: 'projectId' },
    messages: { type: 'hasMany', model: 'BuilderMessage', foreignKey: 'conversationId' },
  }
}
