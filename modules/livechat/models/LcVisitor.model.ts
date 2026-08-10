import { BaseModel, Model } from '@buildlish/core'

/**
 * LcVisitor — anonymous or identified person that has interacted with
 * any chat channel. De-anonymises to a `contacts` row as soon as they
 * give an email/phone. Tracks pages visited, browser, geo, and the
 * cumulative lifetime stats (sessions, last seen).
 */
@Model({ tableName: 'lc_visitors', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LcVisitor extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    visitorToken: { type: 'string', required: true, length: 200, unique: true },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    isIdentified: { type: 'boolean', default: false },
    fullName: { type: 'string', length: 200 },
    email: { type: 'string', length: 300 },
    phone: { type: 'string', length: 50 },
    avatarUrl: { type: 'string', length: 1000 },
    locale: { type: 'string', length: 10 },
    timezone: { type: 'string', length: 60 },
    firstSeenAt: { type: 'datetime' },
    lastSeenAt: { type: 'datetime' },
    sessionCount: { type: 'integer', default: 0 },
    totalConversationsCount: { type: 'integer', default: 0 },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    deviceKind: {
      type: 'enum', enumName: 'lc_visitor_device_kind_enum',
      enum: ['desktop', 'mobile', 'tablet', 'kiosk', 'embedded', 'bot', 'unknown'],
    },
    browserName: { type: 'string', length: 100 },
    osName: { type: 'string', length: 100 },
    geolocationCountry: { type: 'string', length: 2 },
    geolocationCity: { type: 'string', length: 120 },
    referrerUrl: { type: 'string', length: 1000 },
    landingPageUrl: { type: 'string', length: 1000 },
    currentPageUrl: { type: 'string', length: 1000 },
    pagesViewedJson: { type: 'jsonb' },
    utmSource: { type: 'string', length: 200 },
    utmMedium: { type: 'string', length: 200 },
    utmCampaign: { type: 'string', length: 200 },
    isOnline: { type: 'boolean', default: false },
    isTyping: { type: 'boolean', default: false },
    isBlocked: { type: 'boolean', default: false },
    blockReason: { type: 'string', length: 300 },
    notes: { type: 'text' },
    tags: { type: 'tags' },
    customAttributesJson: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['visitorToken'], unique: true },
    { columns: ['contactId'] },
    { columns: ['email'] },
    { columns: ['phone'] },
    { columns: ['lastSeenAt'] },
    { columns: ['isOnline'] },
  ]
}
