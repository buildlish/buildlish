import { BaseModel, Model } from '@buildlish/core'
import type { WorkflowDefinition } from '@buildlish/core'

@Model({
  tableName: 'builder_projects',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false
})
export class BuilderProject extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    description: { type: 'text' },

    // Module configuration: { icon, color, category, sequence, dependencies }
    moduleConfig: { type: 'jsonb' },

    status: {
      type: 'enum',
      enumName: 'builder_project_status_enum',
      enum: ['draft', 'generating', 'generated', 'deploying', 'deployed', 'failed', 'archived'],
      default: 'draft'
    },

    targetType: {
      type: 'enum',
      enumName: 'builder_target_type_enum',
      enum: ['new_module', 'extend_module', 'addon'],
      default: 'new_module'
    },

    extendModule: { type: 'string', length: 50 },

    // Generated manifest.json content
    manifest: { type: 'jsonb' },

    // { models: ['ModelA'], views: 5, menus: 3, actions: 0 }
    summary: { type: 'jsonb' },

    outputPath: { type: 'string', length: 500 },
    version: { type: 'string', length: 20, default: '1.0.0' },
    lastGeneratedAt: { type: 'timestamptz' },
    lastDeployedAt: { type: 'timestamptz' },

    conversationId: {
      type: 'uuid',
      reference: { table: 'builder_conversations', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['status'] },
    { columns: ['conversationId'] },
  ]

  // ─── Workflow Definition ─────────────────────────────────────
  static workflow: WorkflowDefinition = {
    field: 'status',
    states: {
      draft:      { label: 'Draft',      sequence: 1, color: '#6366f1' },
      generating: { label: 'Generating', sequence: 2, color: '#f59e0b' },
      generated:  { label: 'Generated',  sequence: 3, color: '#3b82f6' },
      deploying:  { label: 'Deploying',  sequence: 4, color: '#f97316' },
      deployed:   { label: 'Deployed',   sequence: 5, color: '#22c55e' },
      failed:     { label: 'Failed',     sequence: 6, color: '#ef4444' },
      archived:   { label: 'Archived',   sequence: 7, color: '#94a3b8' },
    },
    transitions: [
      { from: 'draft',      to: 'generating', label: 'Generate' },
      { from: 'generating', to: 'generated',  label: 'Complete' },
      { from: 'generating', to: 'deploying',  label: 'Deploy' },
      { from: 'generating', to: 'failed',     label: 'Failed' },
      { from: 'generated',  to: 'deploying',  label: 'Deploy' },
      { from: 'deploying',  to: 'deployed',   label: 'Success' },
      { from: 'deploying',  to: 'failed',     label: 'Failed' },
      { from: 'generated',  to: 'draft',      label: 'Regenerate' },
      { from: 'failed',     to: 'draft',      label: 'Retry' },
      { from: 'failed',     to: 'deploying',  label: 'Retry Deploy' },
      { from: 'deployed',   to: 'draft',      label: 'Regenerate' },
      { from: 'deployed',   to: 'deploying',  label: 'Redeploy' },
      { from: ['draft', 'generated', 'failed', 'deployed'], to: 'archived', label: 'Archive' },
    ],
  }

  static relations = {
    conversation: { type: 'belongsTo', model: 'BuilderConversation', foreignKey: 'conversationId' },
    artifacts: { type: 'hasMany', model: 'BuilderArtifact', foreignKey: 'projectId' },
    deployments: { type: 'hasMany', model: 'BuilderDeployment', foreignKey: 'projectId' },
  }

  // ─── Action Methods ────────────────────────────────────────
  static async actionDeploy(ids: string[], context: any) {
    for (const id of ids) {
      await this.update(id, { status: 'deployed', lastDeployedAt: new Date() })
    }
    return {
      effect: 'notification' as const,
      message: `${ids.length} project(s) deployed successfully`,
      type: 'success' as const,
    }
  }

  static async actionRegenerate(ids: string[], context: any) {
    for (const id of ids) {
      await this.update(id, { status: 'generating' })
    }
    return {
      effect: 'notification' as const,
      message: `${ids.length} project(s) queued for regeneration`,
      type: 'success' as const,
    }
  }

  static async actionArchive(ids: string[], context: any) {
    for (const id of ids) {
      await this.update(id, { status: 'archived' })
    }
    return {
      effect: 'notification' as const,
      message: `${ids.length} project(s) archived`,
      type: 'success' as const,
    }
  }
}
