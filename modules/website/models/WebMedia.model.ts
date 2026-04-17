import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'web_media',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebMedia extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    fileName: { type: 'string', required: true, length: 500 },
    fileUrl: { type: 'string', required: true },

    fileType: {
      type: 'enum',
      enumName: 'web_media_file_type_enum',
      enum: ['image', 'video', 'document', 'audio', 'other'],
      default: 'image'
    },

    mimeType: { type: 'string', length: 100 },
    fileSize: { type: 'integer' },
    altText: { type: 'string', length: 500 },
    width: { type: 'integer' },
    height: { type: 'integer' },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'SET NULL' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    folder: { type: 'string', length: 200, default: '/' },
    tags: { type: 'array', arrayType: 'string' },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['fileType'] },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['folder'] }
  ]
}
