import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'builder_deployments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class BuilderDeployment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'builder_projects', field: 'id', onDelete: 'CASCADE' }
    },

    status: {
      type: 'enum',
      enumName: 'builder_deployment_status_enum',
      enum: ['pending', 'writing_files', 'registering', 'seeding', 'success', 'failed', 'rolled_back'],
      default: 'pending'
    },

    artifactCount: { type: 'integer', default: 0 },
    filesWritten: { type: 'jsonb' },

    deployMethod: {
      type: 'enum',
      enumName: 'builder_deploy_method_enum',
      enum: ['hot_load', 'restart_required'],
      default: 'hot_load'
    },

    error: { type: 'text' },
    errorDetails: { type: 'jsonb' },

    startedAt: { type: 'timestamptz' },
    completedAt: { type: 'timestamptz' },

    rollbackData: { type: 'jsonb' },

    deployedBy: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['projectId'] },
    { columns: ['status'] },
  ]

  static relations = {
    project: { type: 'belongsTo', model: 'BuilderProject', foreignKey: 'projectId' },
    deployer: { type: 'belongsTo', model: 'User', foreignKey: 'deployedBy' },
  }
}
