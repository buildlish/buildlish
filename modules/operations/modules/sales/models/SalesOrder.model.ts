import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Sales Order — quote → confirmed sale → delivered → invoiced.
 *
 * Single document moving through stages instead of separate Quote /
 * SalesOrder / DeliveryNote / Invoice tables (Odoo's approach, which
 * creates traceability headaches across joins). State transitions:
 *
 *   draft → sent → confirmed → done → invoiced
 *           ↘ cancelled
 *
 * UTM tracking is built in at the top level (no plugin needed). For
 * multi-touch attribution, each touchpoint that contributed to the deal
 * is recorded in `ops_sales_touchpoints` — the SO itself only stores
 * the LAST (closing) touchpoint plus aggregated first/middle ids.
 */
@Model({
  tableName: 'ops_sales_orders',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalesOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 100, unique: true },     // sequence: SO/2024/0001
    reference: { type: 'string', length: 100 },                              // customer PO ref
    description: { type: 'text' },

    // Parties
    partnerId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    partnerInvoiceId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    partnerShippingId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },                                             // primary human contact

    // Sales context
    salespersonId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    salesTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    pricelistId: { type: 'uuid', reference: { table: 'ops_pricelists', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },

    // Stage machine
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'ops_sales_state_enum',
      enum: ['draft', 'sent', 'confirmed', 'done', 'invoiced', 'cancelled'],
      default: 'draft',
      required: true,
    },
    invoiceStatus: {
      type: 'enum',
      enumName: 'ops_sales_invoice_status_enum',
      enum: ['no', 'to_invoice', 'partially_invoiced', 'invoiced'],
      default: 'no',
    },
    deliveryStatus: {
      type: 'enum',
      enumName: 'ops_sales_delivery_status_enum',
      enum: ['pending', 'partially_delivered', 'delivered', 'cancelled'],
      default: 'pending',
    },

    // Dates
    orderDate: { type: 'datetime' },
    confirmedAt: { type: 'datetime' },
    validityDate: { type: 'date' },           // quote expiry
    commitmentDate: { type: 'date' },         // promised delivery
    deliveredAt: { type: 'datetime' },

    // Totals (recomputed by hooks)
    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    paidAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    dueAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Payment + shipping policy
    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    fiscalPositionId: { type: 'uuid', reference: { table: 'acc_fiscal_positions', field: 'id', onDelete: 'SET NULL' } },
    incoterm: { type: 'string', length: 10 },
    deliveryMethodId: { type: 'uuid', reference: { table: 'ops_delivery_methods', field: 'id', onDelete: 'SET NULL' } },
    deliveryCarrierId: { type: 'uuid', reference: { table: 'ops_carriers', field: 'id', onDelete: 'SET NULL' } },

    // ── UTM Attribution (denormalized strings for fast scan) ──
    utmSource: { type: 'string', length: 100 },          // 'google', 'newsletter'
    utmMedium: { type: 'string', length: 100 },          // 'cpc', 'email'
    utmCampaign: { type: 'string', length: 200 },        // 'spring_sale_2024'
    utmTerm: { type: 'string', length: 200 },            // keyword
    utmContent: { type: 'string', length: 200 },         // ad variant
    utmReferrer: { type: 'string', length: 500 },
    landingPage: { type: 'string', length: 500 },
    deviceType: { type: 'string', length: 30 },          // 'mobile' | 'desktop' | 'tablet'

    // ── UTM Attribution (catalog FKs — populated when utm module installed) ──
    utmSourceId:   { type: 'uuid', reference: { table: 'ops_utm_sources',   field: 'id', onDelete: 'SET NULL' } },
    utmMediumId:   { type: 'uuid', reference: { table: 'ops_utm_mediums',   field: 'id', onDelete: 'SET NULL' } },
    utmCampaignId: { type: 'uuid', reference: { table: 'ops_utm_campaigns', field: 'id', onDelete: 'SET NULL' } },
    utmContentId:  { type: 'uuid', reference: { table: 'ops_utm_contents',  field: 'id', onDelete: 'SET NULL' } },
    utmTermId:     { type: 'uuid', reference: { table: 'ops_utm_terms',     field: 'id', onDelete: 'SET NULL' } },

    // ── Analytical accounting (so team revenue routes to the right GL dim) ──
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },

    // ── Lead origin (set when this order was converted from a CRM lead) ──
    crmLeadId: { type: 'uuid', reference: { table: 'crm_leads', field: 'id', onDelete: 'SET NULL' } },

    // Multi-touch attribution
    firstTouchpointId: { type: 'uuid', reference: { table: 'ops_sales_touchpoints', field: 'id', onDelete: 'SET NULL' } },
    lastTouchpointId: { type: 'uuid', reference: { table: 'ops_sales_touchpoints', field: 'id', onDelete: 'SET NULL' } },
    touchCount: { type: 'integer', default: 1 },

    // Win/loss analytics
    lostReasonCode: { type: 'string', length: 60 },
    aiScore: { type: 'integer' },                        // 0..100 win probability (filled by agent)
    aiSuggestedDiscount: { type: 'decimal', precision: 5, scale: 2 },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['partnerId'] },
    { columns: ['state'] },
    { columns: ['salespersonId'] },
    { columns: ['orderDate'] },
    { columns: ['utmCampaign'] },
    { columns: ['utmSource', 'utmMedium'] },
    { columns: ['utmCampaignId'] },
    { columns: ['utmSourceId', 'utmMediumId'] },
    { columns: ['firstTouchpointId'] },
    { columns: ['analyticAccountId'] },
    { columns: ['salesTeamId', 'state'] },
    { columns: ['crmLeadId'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // The accounting posting engine listens on `sale:confirmed` and
  // `sale:cancelled` to generate balanced journal entries automatically.

  static async actionSend(ids: string[]) {
    for (const id of ids) {
      const so: any = await (this as any).findById(id)
      if (!so || so.state !== 'draft') continue
      await (this as any).update(id, { state: 'sent' })
      eventBus.emit('sale:sent', { id, ...so })
    }
    return { effect: 'reload' as const, message: `${ids.length} quotation(s) sent`, type: 'success' as const }
  }

  static async actionConfirm(ids: string[]) {
    for (const id of ids) {
      const so: any = await (this as any).findById(id)
      if (!so || !['draft', 'sent'].includes(so.state)) continue
      await (this as any).update(id, { state: 'confirmed', confirmedAt: new Date(), invoiceStatus: 'to_invoice' })
      eventBus.emit('sale:confirmed', { id, ...so, state: 'confirmed' })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) confirmed`, type: 'success' as const }
  }

  static async actionMarkDelivered(ids: string[]) {
    for (const id of ids) {
      const so: any = await (this as any).findById(id)
      if (!so || so.state !== 'confirmed') continue
      await (this as any).update(id, { deliveryStatus: 'delivered', deliveredAt: new Date(), state: 'done' })
      eventBus.emit('sale:delivered', { id, ...so })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) marked delivered`, type: 'success' as const }
  }

  static async actionInvoice(ids: string[]) {
    for (const id of ids) {
      const so: any = await (this as any).findById(id)
      if (!so || !['confirmed', 'done'].includes(so.state)) continue
      await (this as any).update(id, { invoiceStatus: 'invoiced', state: 'invoiced' })
      eventBus.emit('sale:invoiced', { id, ...so })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) invoiced`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const so: any = await (this as any).findById(id)
      if (!so || so.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled', deliveryStatus: 'cancelled' })
      eventBus.emit('sale:cancelled', { id, ...so })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) cancelled`, type: 'warning' as const }
  }

  static async actionResetToDraft(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'draft', confirmedAt: null, deliveredAt: null })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) reset to draft`, type: 'info' as const }
  }
}
