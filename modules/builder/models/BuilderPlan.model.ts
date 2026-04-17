import { BaseModel, Model } from '@buildlish/core'
import type { WorkflowDefinition } from '@buildlish/core'

@Model({
  tableName: 'builder_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class BuilderPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    status: {
      type: 'enum',
      enumName: 'builder_plan_status_enum',
      enum: ['draft', 'planning', 'ready', 'in_progress', 'completed', 'archived'],
      default: 'draft',
    },

    // The raw user description / requirement input
    requirement: { type: 'text', required: true },

    // Phased plan: Array<{ id, name, description, sequence, status, tasks: Array<{ id, title, status, skill?, skillInput?, notes? }> }>
    phases: { type: 'jsonb', default: '[]' },

    // Mermaid diagram strings
    erdDiagram: { type: 'text' },
    workflowDiagram: { type: 'text' },
    userJourneyDiagram: { type: 'text' },

    // Analysis result from CoPilotAnalyzer
    recommendation: { type: 'jsonb' },

    // Module config extracted from recommendation
    moduleConfig: { type: 'jsonb' },

    // Progress tracking
    totalTasks: { type: 'integer', default: 0 },
    completedTasks: { type: 'integer', default: 0 },

    // Link to project and conversation once building starts
    projectId: {
      type: 'uuid',
      reference: { table: 'builder_projects', field: 'id', onDelete: 'SET NULL' },
    },
    conversationId: {
      type: 'uuid',
      reference: { table: 'builder_conversations', field: 'id', onDelete: 'SET NULL' },
    },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['status'] },
    { columns: ['projectId'] },
    { columns: ['conversationId'] },
  ]

  static workflow: WorkflowDefinition = {
    field: 'status',
    states: {
      draft:       { label: 'Draft',       sequence: 1, color: '#6366f1' },
      planning:    { label: 'Planning',    sequence: 2, color: '#f59e0b' },
      ready:       { label: 'Ready',       sequence: 3, color: '#3b82f6' },
      in_progress: { label: 'In Progress', sequence: 4, color: '#f97316' },
      completed:   { label: 'Completed',   sequence: 5, color: '#22c55e' },
      archived:    { label: 'Archived',    sequence: 6, color: '#94a3b8' },
    },
    transitions: [
      { from: 'draft', to: 'planning', label: 'Analyze' },
      { from: 'planning', to: 'ready', label: 'Plan Ready' },
      { from: 'ready', to: 'in_progress', label: 'Start Building' },
      { from: 'in_progress', to: 'completed', label: 'Complete' },
      { from: ['draft', 'ready', 'in_progress', 'completed'], to: 'archived', label: 'Archive' },
      { from: 'ready', to: 'draft', label: 'Re-plan' },
    ],
  }

  static relations = {
    project: { type: 'belongsTo', model: 'BuilderProject', foreignKey: 'projectId' },
    conversation: { type: 'belongsTo', model: 'BuilderConversation', foreignKey: 'conversationId' },
  }
}
