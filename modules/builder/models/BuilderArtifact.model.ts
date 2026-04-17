import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'builder_artifacts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class BuilderArtifact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'builder_projects', field: 'id', onDelete: 'CASCADE' }
    },

    conversationId: {
      type: 'uuid',
      reference: { table: 'builder_conversations', field: 'id', onDelete: 'SET NULL' }
    },

    artifactType: {
      type: 'enum',
      enumName: 'builder_artifact_type_enum',
      enum: ['model', 'view', 'menu', 'manifest', 'action', 'component', 'widget', 'i18n', 'data', 'route', 'service', 'index', 'other'],
      required: true
    },

    name: { type: 'string', required: true, length: 200 },
    filePath: { type: 'string', required: true, length: 500 },

    content: { type: 'text', required: true },
    language: { type: 'string', length: 20, default: 'typescript' },

    version: { type: 'integer', default: 1 },
    previousContent: { type: 'text' },

    isValid: { type: 'boolean', default: true },
    validationErrors: { type: 'jsonb' },

    isWritten: { type: 'boolean', default: false },
    writtenAt: { type: 'timestamptz' },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['projectId'] },
    { columns: ['conversationId'] },
    { columns: ['artifactType'] },
    { columns: ['projectId', 'filePath'] },
  ]

  static relations = {
    project: { type: 'belongsTo', model: 'BuilderProject', foreignKey: 'projectId' },
    conversation: { type: 'belongsTo', model: 'BuilderConversation', foreignKey: 'conversationId' },
  }
}
