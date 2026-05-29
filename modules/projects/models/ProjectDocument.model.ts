import { BaseModel, Model } from '@buildlish/core'

/**
 * Project Document — typed attachment / link on a project.
 *
 * Covers PRDs, design files, contracts, meeting notes, briefs. The `kind`
 * enum drives the icon / preview in the UI. `url` either points to an
 * S3 object (uploaded file) or an external link (Figma, Notion, Drive).
 */
@Model({
  tableName: 'project_documents',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectDocument extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    taskId:    { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },
    milestoneId:{ type: 'uuid', reference: { table: 'project_milestones', field: 'id', onDelete: 'SET NULL' } },

    name:        { type: 'string', required: true, length: 250 },
    description: { type: 'text' },

    kind: {
      type: 'enum',
      enumName: 'project_document_kind_enum',
      enum: ['prd', 'brief', 'spec', 'design', 'wireframe', 'contract', 'sow', 'meeting_notes',
             'report', 'invoice', 'image', 'video', 'audio', 'spreadsheet', 'presentation',
             'code', 'link', 'other'],
      default: 'other',
      required: true,
    },

    url:          { type: 'url', required: true, length: 1000 },
    mimeType:     { type: 'string', length: 100 },
    fileSizeBytes:{ type: 'bigint' },
    thumbnailUrl: { type: 'url', length: 1000 },

    // External source (Figma file id, Google Drive doc id, etc.)
    sourceSystem: { type: 'string', length: 60 },     // 'figma' | 'gdrive' | 'notion' | 's3'
    sourceId:     { type: 'string', length: 200 },

    // Versioning
    version:      { type: 'string', length: 20 },
    isLatest:     { type: 'boolean', default: true },
    supersededById:{ type: 'uuid', reference: { table: 'project_documents', field: 'id', onDelete: 'SET NULL' } },

    // Visibility / governance
    isInternalOnly: { type: 'boolean', default: false },
    isClientFacing: { type: 'boolean', default: false },
    isApproved:     { type: 'boolean', default: false },
    approvedById:   { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt:     { type: 'datetime' },

    uploadedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    tags:         { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['projectId', 'kind'] },
    { columns: ['taskId'] },
    { columns: ['uploadedById'] },
  ]
}
