import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Quality Certificate — formal certifications and Certificates of
 * Conformance (CoC) for products, lots, processes, sites, or vendors.
 *
 *   - Vendor cert: "Acme Inc is ISO 9001:2015 certified through 2028-03-15"
 *   - Product cert: "Lot #L-2026-0042 meets FDA 21 CFR 211"
 *   - Process cert: "Site Riyadh-A is HACCP-certified"
 *   - Calibration cert: "Caliper #C-019 calibrated 2026-04-01"
 *
 * Renewal management mirrors the fleet insurance pattern — the
 * by-expiry view surfaces what's due to be renewed.
 */
@Model({
  tableName: 'ops_quality_certificates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class QualityCertificate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identification
    name: { type: 'string', required: true, length: 200 },
    certificateNumber: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    // Classification
    certificateType: {
      type: 'enum',
      enumName: 'ops_quality_certificate_type_enum',
      enum: ['iso_9001', 'iso_14001', 'iso_45001', 'iso_22000', 'haccp', 'gmp', 'gdp', 'halal', 'kosher', 'fda', 'ce', 'rohs', 'ul', 'ce_calibration', 'coc', 'cofa', 'material_test_report', 'other'],
      default: 'coc',
    },
    standard: { type: 'string', length: 200 },                               // 'ISO 9001:2015'
    scope: { type: 'text' },

    // What it certifies (any subset)
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    siteId: { type: 'uuid' },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Issuer
    issuerName: { type: 'string', required: true, length: 200 },             // 'BSI', 'TÜV', vendor name for CoC
    issuerCountry: { type: 'string', length: 3 },
    issuerContactEmail: { type: 'string', length: 200 },
    accreditationBody: { type: 'string', length: 200 },                      // 'UKAS', 'ANAB'

    // Validity
    issuedAt: { type: 'date', required: true },
    effectiveFrom: { type: 'date' },
    expiresAt: { type: 'date' },
    isPerpetual: { type: 'boolean', default: false },                        // some CoCs are one-shot, no expiry

    // Renewal
    autoRenew: { type: 'boolean', default: false },
    renewalNoticeDays: { type: 'integer', default: 60 },                     // alert this many days before expiry
    renewedFromId: { type: 'uuid', reference: { table: 'ops_quality_certificates', field: 'id', onDelete: 'SET NULL' } },
    renewedToId: { type: 'uuid', reference: { table: 'ops_quality_certificates', field: 'id', onDelete: 'SET NULL' } },

    // Verification (for vendor-supplied certificates)
    verifiedAt: { type: 'datetime' },
    verifiedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    verificationMethod: { type: 'string', length: 100 },                     // 'issuer_portal' | 'phone_check' | 'audit'
    verificationNotes: { type: 'text' },

    // Linkage
    inspectionId: { type: 'uuid', reference: { table: 'ops_quality_inspections', field: 'id', onDelete: 'SET NULL' } },
    auditId: { type: 'uuid', reference: { table: 'ops_quality_audits', field: 'id', onDelete: 'SET NULL' } },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_quality_certificate_state_enum',
      enum: ['draft', 'pending_verification', 'active', 'expiring', 'expired', 'revoked', 'superseded', 'rejected'],
      default: 'draft',
      required: true,
    },
    revokedAt: { type: 'datetime' },
    revocationReason: { type: 'string', length: 500 },

    // Documents
    documentUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['certificateNumber'], unique: true },
    { columns: ['certificateType'] },
    { columns: ['vendorId'] },
    { columns: ['productVariantId'] },
    { columns: ['lotId'] },
    { columns: ['state'] },
    { columns: ['expiresAt'] },
  ]

  static async actionVerify(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'active') continue
      await (this as any).update(id, { state: 'active', verifiedAt: now })
      eventBus.emit('certificate:verified', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} certificate(s) verified`, type: 'success' as const }
  }

  static async actionRevoke(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'revoked') continue
      await (this as any).update(id, { state: 'revoked', revokedAt: now })
      eventBus.emit('certificate:revoked', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} certificate(s) revoked`, type: 'danger' as const }
  }
}
