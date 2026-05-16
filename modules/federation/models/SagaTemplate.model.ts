import { BaseModel, Model } from '@buildlish/core'

/**
 * SagaTemplate — stored, named, reusable saga definitions.
 *
 * Each row is a complete SagaDefinition that can be:
 *   • Edited visually in the Federation → Saga Editor page
 *   • Executed on demand via POST /api/v1/saga_templates/:id/run
 *   • Triggered programmatically from cron jobs, workflows, or other modules
 *
 * The `definition` jsonb column matches the SagaDefinition type exported
 * from @buildlish/core: { name, steps: [{ name, forward, compensate?, ... }] }.
 *
 * Each execution still uses the Saga engine — the templates are just
 * storage. Per-execution state lives in Redis (buildlish:saga:<id>)
 * and is exposed by the existing Federation → Sagas page.
 */
@Model({
  tableName: 'saga_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SagaTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 80,
            help: 'Stable identifier used by triggers and other modules' },
    description: { type: 'text' },

    /** Tags for filtering / grouping in the editor */
    tags: { type: 'jsonb' },

    /** The full SagaDefinition object: { name, steps: [...] } */
    definition: { type: 'jsonb', required: true, default: '{"name":"","steps":[]}' },

    /** Default input passed to Saga.run() — overridable per execution */
    defaultInput: { type: 'jsonb' },

    /** Whether this template is enabled for execution */
    isActive: { type: 'boolean', default: true },

    /** Provenance — manual, AI-generated, imported, etc. */
    source: {
      type: 'enum',
      enumName: 'saga_template_source_enum',
      enum: ['manual', 'ai_generated', 'imported', 'template'],
      default: 'manual',
    },

    /** Stats — kept current by the run endpoint */
    runCount:        { type: 'integer', default: 0 },
    successCount:    { type: 'integer', default: 0 },
    rollbackCount:   { type: 'integer', default: 0 },
    lastRunAt:       { type: 'timestamptz' },
    lastSagaId:      { type: 'uuid' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['isActive'] },
    { columns: ['source'] },
  ]
}
