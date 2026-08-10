import { BaseModel, Model } from '@buildlish/core'

/**
 * POSConfig — one row per terminal / register.
 *
 * Why per-terminal? Because each register can have different
 * configuration: which payment methods are enabled, which printer
 * to use, which categories show on the touch grid, default
 * pricelist. Restaurant chains run dozens of these (front-of-
 * house tablets, kitchen-display systems, mobile order-takers).
 *
 * `posCategories` is a one-to-many via POSCategoryProduct so the
 * SAME product can appear under multiple registers without copy-
 * paste. Touch-grid layout (which categories show, in what order)
 * lives here too.
 *
 * The receipt header/footer fields cover the most common
 * customization (business name, tax id, thank-you line) without
 * needing a template engine for the MVP.
 */
@Model({
  tableName: 'pos_configs',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A configured POS terminal — payment methods, printer, default pricelist.',
    module: 'pos',
    nameField: 'name',
    summaryFields: ['code', 'isActive', 'sessionState'],
  },
})
export class POSConfig extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    /** Optional company / branch scope so multi-branch businesses
     *  can roll up reporting cleanly. Reference left soft so
     *  workspaces without a branches model still install. */
    branchId: { type: 'uuid' },
    companyId: { type: 'uuid' },

    /** Soft pricelist link — uses `pricelists` table when products
     *  module is loaded. */
    defaultPricelistId: {
      type: 'uuid',
      reference: { table: 'pricelists', onDelete: 'SET NULL' },
    },

    /** Currency code (ISO 4217). Defaults set per tenant in dev. */
    currency: { type: 'string', length: 8, default: 'SAR' },

    /** Customer required at start of order. Off → walk-in default;
     *  on → cashier must pick a contact before adding lines. */
    requireCustomer: { type: 'boolean', default: false },

    /** Display tax on receipts as a separate line. */
    taxInclusive: { type: 'boolean', default: true },
    taxRate: { type: 'decimal', precision: 6, scale: 4, default: 0 },

    /** Receipt customisation. */
    receiptHeader: { type: 'text' },
    receiptFooter: { type: 'text' },
    receiptShowQrCode: { type: 'boolean', default: true },

    /** Cash drawer settings. */
    cashControl: { type: 'boolean', default: true },
    cashDifferenceTolerance: { type: 'decimal', precision: 10, scale: 2, default: 0 },

    /** Live session state cache — gets bumped by SessionEngine
     *  on open/close so terminal UIs can quickly know whether a
     *  cashier needs to open a new session. */
    sessionState: {
      type: 'enum',
      enumName: 'pos_config_session_state',
      enum: ['closed', 'opening', 'open', 'closing'],
      default: 'closed',
    },
    activeSessionId: {
      type: 'uuid',
      reference: { table: 'pos_sessions', onDelete: 'SET NULL' },
    },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
    { columns: ['sessionState'] },
  ]
}
