import { BaseModel, Model } from '@buildlish/core'

/**
 * ApiChannelConnection — 1:1 extension of a `discuss_channels` row
 * where `kind='api'`. This is Chatwoot's `Channel::Api`: a generic
 * programmatic channel any system can push into and receive
 * callbacks from.
 *
 * `identifier` is the public handle used in the ingestion URLs
 * (`/api/channels/:identifier/messages`). `outboundWebhookUrl`
 * receives our outbound messages. `hmacToken` (optional) signs/
 * verifies both directions.
 */
@Model({
  tableName: 'api_channels',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A generic programmatic (API) channel: ingest via REST, deliver via webhook.',
    module: 'discuss.api',
    nameField: 'identifier',
  },
})
export class ApiChannelConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    /** Public handle in the ingestion URL. Unique. */
    identifier: { type: 'string', length: 120, unique: true, required: true },
    /** HMAC secret for X-Discuss-Signature on both directions. */
    hmacToken: { type: 'string', length: 200 },
    /** When true, inbound requests MUST carry a valid signature. */
    hmacMandatory: { type: 'boolean', default: false },
    /** Where we POST outbound messages. */
    outboundWebhookUrl: { type: 'string', length: 2000 },
    /** Optional Authorization header value forwarded on outbound. */
    outboundAuthHeader: { type: 'string', length: 500 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['identifier'], unique: true },
  ]
}
