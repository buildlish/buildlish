import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Waybill / Consignment Note — the legal document accompanying goods
 * in transit. Distinct from a `Shipment` (the operational record):
 * a waybill is what the carrier/customs/recipient sign, often standardised
 * (CMR for road in EU, AWB for air, BoL for ocean).
 *
 *   draft → issued → signed_origin → in_transit → signed_destination → closed
 *                                                                  ↘ disputed
 *                                                                  ↘ cancelled
 */
@Model({
  tableName: 'ops_waybills',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Waybill extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identification
    name: { type: 'string', required: true, length: 100, unique: true },     // WB/2026/0001
    waybillNumber: { type: 'string', length: 100, unique: true },            // human / carrier-issued #
    carrierTrackingNumber: { type: 'string', length: 200 },
    masterAwbNumber: { type: 'string', length: 100 },                        // for consolidated air freight

    waybillType: {
      type: 'enum',
      enumName: 'ops_waybill_type_enum',
      enum: ['road_cmr', 'air_awb', 'sea_bol', 'rail', 'courier_label', 'internal', 'other'],
      default: 'courier_label',
    },

    // Linked operational docs
    shipmentId: { type: 'uuid', reference: { table: 'ops_shipments', field: 'id', onDelete: 'SET NULL' } },
    manifestId: { type: 'uuid', reference: { table: 'ops_shipping_manifests', field: 'id', onDelete: 'SET NULL' } },
    routeId: { type: 'uuid', reference: { table: 'ops_routes', field: 'id', onDelete: 'SET NULL' } },

    // Parties
    shipperId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    consigneeId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    carrierId: { type: 'uuid', reference: { table: 'ops_carriers', field: 'id', onDelete: 'SET NULL' } },
    notifyPartyId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Addresses (denormalised — waybill is a legal document, snapshot at issue)
    shipperAddress: { type: 'jsonb' },
    consigneeAddress: { type: 'jsonb' },
    notifyAddress: { type: 'jsonb' },

    // Goods snapshot
    goodsDescription: { type: 'text' },
    packageCount: { type: 'integer' },
    packageType: { type: 'string', length: 60 },                             // 'box' | 'pallet' | 'crate' | 'envelope'
    grossWeight: { type: 'decimal', precision: 12, scale: 4 },
    netWeight: { type: 'decimal', precision: 12, scale: 4 },
    volume: { type: 'decimal', precision: 12, scale: 4 },
    chargeableWeight: { type: 'decimal', precision: 12, scale: 4 },

    declaredValue: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Commercial terms
    incoterm: { type: 'string', length: 10 },
    paymentMethod: {
      type: 'enum',
      enumName: 'ops_waybill_payment_method_enum',
      enum: ['prepaid', 'collect', 'cod', 'third_party'],
      default: 'prepaid',
    },
    freightCharge: { type: 'decimal', precision: 18, scale: 4 },
    surchargeAmount: { type: 'decimal', precision: 18, scale: 4 },
    totalCharge: { type: 'decimal', precision: 18, scale: 4 },

    // Customs (international)
    hsCodes: { type: 'jsonb' },                                              // ['8517.13', ...]
    originCountry: { type: 'string', length: 3 },
    destinationCountry: { type: 'string', length: 3 },
    customsDeclarationNumber: { type: 'string', length: 100 },
    isDangerousGoods: { type: 'boolean', default: false },
    dangerousGoodsClass: { type: 'string', length: 20 },
    unNumber: { type: 'string', length: 10 },

    // Dates
    issuedAt: { type: 'datetime' },
    pickedUpAt: { type: 'datetime' },
    deliveredAt: { type: 'datetime' },
    expectedDeliveryAt: { type: 'datetime' },

    // Signatures
    shipperSignatureUrl: { type: 'string', length: 500 },
    shipperSignedAt: { type: 'datetime' },
    carrierSignatureUrl: { type: 'string', length: 500 },
    carrierSignedAt: { type: 'datetime' },
    consigneeSignatureUrl: { type: 'string', length: 500 },
    consigneeSignedAt: { type: 'datetime' },
    consigneeSignedBy: { type: 'string', length: 200 },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_waybill_state_enum',
      enum: ['draft', 'issued', 'signed_origin', 'in_transit', 'signed_destination', 'closed', 'disputed', 'cancelled'],
      default: 'draft',
      required: true,
    },

    // Documents
    pdfUrl: { type: 'string', length: 500 },
    labelUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['waybillNumber'], unique: true },
    { columns: ['carrierTrackingNumber'] },
    { columns: ['shipmentId'] },
    { columns: ['shipperId'] },
    { columns: ['consigneeId'] },
    { columns: ['state'] },
  ]

  static async actionIssue(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state !== 'draft') continue
      await (this as any).update(id, { state: 'issued', issuedAt: now })
      eventBus.emit('waybill:issued', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} waybill(s) issued`, type: 'success' as const }
  }

  static async actionMarkPickedUp(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w) continue
      await (this as any).update(id, { state: 'in_transit', pickedUpAt: now })
      eventBus.emit('waybill:picked_up', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} waybill(s) picked up`, type: 'info' as const }
  }

  static async actionMarkDelivered(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state === 'closed') continue
      await (this as any).update(id, { state: 'signed_destination', deliveredAt: now, consigneeSignedAt: now })
      eventBus.emit('waybill:delivered', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} waybill(s) delivered`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state === 'closed') continue
      await (this as any).update(id, { state: 'closed' })
      eventBus.emit('waybill:closed', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} waybill(s) closed`, type: 'success' as const }
  }

  static async actionDispute(ids: string[]) {
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w) continue
      await (this as any).update(id, { state: 'disputed' })
      eventBus.emit('waybill:disputed', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} waybill(s) disputed`, type: 'danger' as const }
  }
}
