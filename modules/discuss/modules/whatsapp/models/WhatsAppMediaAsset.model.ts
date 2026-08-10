import { BaseModel, Model } from '@buildlish/core'

/**
 * WhatsAppMediaAsset — index of media uploaded to Meta.
 *
 * Meta's media flow: upload to their /media endpoint, get back a
 * media_id valid for 30 days. To send the same image to ten
 * recipients we upload ONCE and reference the id ten times.
 *
 * We track every upload here so re-sends within the 30-day
 * window can skip the upload, and so the periodic cleanup job
 * can prune expired ids without re-downloading anything.
 *
 * `objectUrl` is the workspace's own storage URL (S3 etc.) — the
 * authoritative copy. `metaMediaId` is the Meta-side handle.
 */
@Model({
  tableName: 'wa_media_assets',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class WhatsAppMediaAsset extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** Workspace-side authoritative copy. */
    objectUrl: { type: 'url', required: true },
    /** sha256 of the bytes — dedupes uploads. */
    sha256: { type: 'string', length: 64 },
    mimeType: { type: 'string', length: 100 },
    sizeBytes: { type: 'integer' },
    filename: { type: 'string', length: 200 },

    /** Meta-issued media id. Lasts 30 days from upload. */
    metaMediaId: { type: 'string', length: 100 },
    /** When the media id expires on Meta's side. */
    expiresAt: { type: 'datetime' },

    /** Optional alt text / caption for accessibility. */
    altText: { type: 'string', length: 500 },

    /** Track usage count + last use so the cleaner can prune
     *  rarely-used uploads. */
    sendCount: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'] },
    { columns: ['sha256'] },
    { columns: ['metaMediaId'] },
    { columns: ['expiresAt'] },
  ]
}
