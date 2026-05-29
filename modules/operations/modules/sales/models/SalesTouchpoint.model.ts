import { BaseModel, Model } from '@buildlish/core'

/**
 * Sales Touchpoint — one row per UTM-tagged interaction that may have
 * contributed to a sale.
 *
 *   Day 1: customer clicks Google Ad (utm_source=google, medium=cpc)        ← first touch
 *   Day 3: customer opens newsletter (utm_source=newsletter, medium=email)
 *   Day 7: customer revisits via direct (no UTM)
 *   Day 9: customer converts                                                ← last touch
 *
 * Attribution models (first/last/linear/u-shape/time-decay) run as queries
 * over this table, so revenue can be re-attributed any time the model
 * changes — without rewriting history on the SO.
 */
@Model({
  tableName: 'ops_sales_touchpoints',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class SalesTouchpoint extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Subject (partner OR anonymous visitor id from cookie)
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    visitorId: { type: 'string', length: 100 },                      // anon cookie / fingerprint

    // UTM payload (denormalised — campaigns can be deleted, this stays for history)
    utmSource: { type: 'string', length: 100 },
    utmMedium: { type: 'string', length: 100 },
    utmCampaign: { type: 'string', length: 200 },
    utmTerm: { type: 'string', length: 200 },
    utmContent: { type: 'string', length: 200 },
    utmReferrer: { type: 'string', length: 500 },
    landingPage: { type: 'string', length: 500 },

    // Channel + device
    channel: { type: 'string', length: 60 },                         // 'organic', 'paid', 'email', 'social', 'direct'
    deviceType: { type: 'string', length: 30 },
    sessionId: { type: 'string', length: 100 },

    // Conversion link (set when a touchpoint is later attributed to a deal)
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },

    timestamp: { type: 'datetime', required: true },
  }

  static indexes = [
    { columns: ['partnerId', 'timestamp'] },
    { columns: ['visitorId', 'timestamp'] },
    { columns: ['utmCampaign'] },
    { columns: ['salesOrderId'] },
  ]
}
