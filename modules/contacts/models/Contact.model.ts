import { BaseModel, Model } from '@buildlish/core'

/**
 * Contact — universal record for any person or organization the business
 * deals with: customers, vendors, leads, partners, employees' next-of-kin,
 * anything. Polymorphic via the `kind` enum so one table serves every
 * downstream module (sales, invoicing, support, HR).
 */
@Model({
  tableName: 'contacts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Contact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    kind: {
      type: 'enum',
      enumName: 'contact_kind_enum',
      enum: ['individual', 'company'],
      default: 'individual',
      required: true,
    },
    name:        { type: 'string', required: true, length: 200 },
    displayName: { type: 'string', length: 200 },
    code:        { type: 'string', unique: true, length: 80,
                   help: 'Optional stable reference (customer id, SKU, etc.)' },

    // For individuals — split name (auto-filled from `name` on form save)
    firstName:  { type: 'string', length: 100 },
    lastName:   { type: 'string', length: 100 },
    middleName: { type: 'string', length: 100 },
    salutation: { type: 'enum',
                  enumName: 'contact_salutation_enum',
                  enum: ['mr', 'mrs', 'ms', 'dr', 'prof'] },
    jobTitle:   { type: 'string', length: 120 },

    // For companies
    legalName:      { type: 'string', length: 200 },
    industry:       { type: 'string', length: 120 },
    sizeEmployees:  { type: 'integer' },

    // Parent / org relationship — employee → company, branch → HQ, etc.
    parentId: { type: 'uuid',
                reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // ── Roles ── (a contact can be many things at once)
    isCustomer: { type: 'boolean', default: false, index: true },
    isVendor:   { type: 'boolean', default: false, index: true },
    isLead:     { type: 'boolean', default: false, index: true },
    isPartner:  { type: 'boolean', default: false, index: true },

    // ── Communication ──
    email:        { type: 'email' },
    emailAlt:     { type: 'email' },
    phone:        { type: 'phone' },
    phoneAlt:     { type: 'phone' },
    mobile:       { type: 'phone' },
    fax:          { type: 'phone' },
    website:      { type: 'url' },
    socialLinks:  { type: 'jsonb',
                    help: '{ linkedin?, twitter?, facebook?, instagram? }' },

    // ── Address (single-line + structured) ──
    addressLine1: { type: 'string', length: 200 },
    addressLine2: { type: 'string', length: 200 },
    city:         { type: 'string', length: 120 },
    state:        { type: 'string', length: 120 },
    postalCode:   { type: 'string', length: 20 },
    countryId:    { type: 'uuid',
                    reference: { table: 'countries', field: 'id', onDelete: 'SET NULL' } },

    // ── Commercial ──
    taxId:           { type: 'string', length: 60, help: 'VAT / EIN / SSN — encrypted at column level by ACL' },
    paymentTerms:    { type: 'string', length: 80, help: 'e.g. "Net 30"' },
    currencyId:      { type: 'uuid',
                       reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    creditLimit:     { type: 'decimal', precision: 18, scale: 2 },
    discountPercent: { type: 'decimal', precision: 5, scale: 2, default: 0 },

    // ── Classification ──
    categoryId: { type: 'uuid',
                  reference: { table: 'contact_categories', field: 'id', onDelete: 'SET NULL' } },
    tags:       { type: 'jsonb',
                  help: 'Array of contact_tag ids' },

    // ── Soft fields ──
    notes:    { type: 'text' },
    avatar:   { type: 'url' },
    color:    { type: 'color' },
    metadata: { type: 'jsonb' },

    // ── Lifecycle ──
    isActive: { type: 'boolean', default: true, index: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['kind', 'isActive'] },
    { columns: ['email'] },
    { columns: ['code'] },
    { columns: ['parentId'] },
    { columns: ['isCustomer'] },
    { columns: ['isVendor'] },
  ]
}
