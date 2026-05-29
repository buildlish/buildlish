import { BaseModel, Model } from '@buildlish/core'

/**
 * WebAIGeneration — a log of one AI generation event in the Studio.
 *
 * Captures the prompt, the model used, the resulting node-tree patch (or code
 * component source), token usage, and whether the user accepted it. This is
 * how we learn what works, replay past generations, and ship the "history"
 * panel inside the Studio.
 */
@Model({
  tableName: 'web_ai_generations',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebAIGeneration extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    kind: {
      type: 'enum',
      enumName: 'web_ai_gen_kind_enum',
      enum: ['section', 'component', 'page', 'edit', 'binding', 'code', 'automation', 'route', 'theme'],
      default: 'section'
    },

    prompt: { type: 'text', required: true },

    // Resolved context snapshot — symbols, tokens, models we showed the AI
    contextSummary: { type: 'jsonb' },

    // The LLM provider id used (resolves to builder_providers or llm_providers)
    providerId: { type: 'string', length: 100 },
    modelName: { type: 'string', length: 200 },

    // Raw LLM response payload
    rawResponse: { type: 'jsonb' },

    // Parsed output — node-tree patch, code-component source, or settings diff
    output: { type: 'jsonb' },

    // Token / cost telemetry
    promptTokens: { type: 'integer' },
    completionTokens: { type: 'integer' },
    totalTokens: { type: 'integer' },
    costUsd: { type: 'decimal', precision: 12, scale: 6 },
    latencyMs: { type: 'integer' },

    status: {
      type: 'enum',
      enumName: 'web_ai_gen_status_enum',
      enum: ['pending', 'streaming', 'completed', 'failed', 'accepted', 'rejected'],
      default: 'pending'
    },

    error: { type: 'text' },

    // What the generation targeted
    pageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'SET NULL' }
    },

    parentNodeId: { type: 'uuid' },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    userId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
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
    page: { type: 'belongsTo', model: 'WebPage', foreignKey: 'pageId' },
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['projectId'] },
    { columns: ['pageId'] },
    { columns: ['userId'] },
    { columns: ['kind'] },
    { columns: ['status'] },
    { columns: ['createdAt'] }
  ]
}
