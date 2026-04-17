import { BaseModel, Model } from '@buildlish/core'
import crypto from 'crypto'

@Model({
  tableName: 'attachments',
  timestamps: true,
  softDelete: true,
  acl: false,
  audit: false,
  cache: false,
  multiTenant: false
})
export class Attachment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // File identity
    name: { type: 'string', required: true, length: 255 },
    fileName: { type: 'string', required: true, length: 255 },
    mimeType: { type: 'string', length: 100 },
    fileSize: { type: 'integer' },
    checksum: { type: 'string', length: 64 },

    // Storage strategy
    storageType: {
      type: 'enum',
      enumName: 'attachment_storage_type_enum',
      enum: ['db', 'local', 's3'],
      default: 'db'
    },
    dbData: { type: 'bytea' },
    storePath: { type: 'string', length: 500 },
    url: { type: 'string', length: 1000 },

    // Polymorphic relation to any record
    resModel: { type: 'string', length: 100 },
    resId: { type: 'uuid' },
    resField: { type: 'string', length: 100 },

    // Metadata
    description: { type: 'text' },
    isPublic: { type: 'boolean', default: false },
    companyId: { type: 'uuid' },
    // createdBy/createdAt/updatedAt/deletedAt managed by framework (timestamps: true, softDelete: true)
  }

  static indexes = [
    { columns: ['resModel', 'resId'] },
    { columns: ['checksum'] },
    { columns: ['companyId'] },
    { columns: ['created_by'] },
  ]

  /** All fields except dbData — use for metadata queries to avoid fetching binary. */
  static metadataFields = [
    'id', 'name', 'fileName', 'mimeType', 'fileSize', 'checksum',
    'storageType', 'storePath', 'url',
    'resModel', 'resId', 'resField',
    'description', 'isPublic', 'companyId',
    'created_by', 'created_at', 'updated_at',
  ]

  /**
   * Compute SHA-256 checksum for deduplication.
   */
  static computeChecksum(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex')
  }

  /**
   * Get attachment metadata (without binary data).
   */
  static async findMeta(id: string): Promise<any> {
    const results = await this.findAll({
      where: { id },
      select: this.metadataFields,
      limit: 1,
    })
    return results[0] || null
  }

  /**
   * Find attachments for a specific record (metadata only).
   */
  static async findByRecord(resModel: string, resId: string, resField?: string): Promise<any[]> {
    const where: Record<string, any> = { resModel, resId }
    if (resField) where.resField = resField
    return this.findAll({
      where,
      select: this.metadataFields,
      orderBy: ['-created_at'],
    })
  }
}
