import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'builder_messages',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class BuilderMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    conversationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'builder_conversations', field: 'id', onDelete: 'CASCADE' }
    },

    role: {
      type: 'enum',
      enumName: 'builder_message_role_enum',
      enum: ['user', 'assistant', 'system', 'tool'],
      required: true
    },

    content: { type: 'text', required: true },

    // Tool call tracking
    toolName: { type: 'string', length: 100 },
    toolInput: { type: 'jsonb' },
    toolOutput: { type: 'jsonb' },

    skillUsed: { type: 'string', length: 50 },

    // Generated artifacts from this message
    artifacts: { type: 'jsonb' },

    tokensUsed: { type: 'integer', default: 0 },
    sequence: { type: 'integer', required: true },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['conversationId'] },
    { columns: ['conversationId', 'sequence'] },
    { columns: ['role'] },
  ]

  static relations = {
    conversation: { type: 'belongsTo', model: 'BuilderConversation', foreignKey: 'conversationId' },
  }
}
