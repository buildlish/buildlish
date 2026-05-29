import { BaseModel, Model } from '@buildlish/core'

/**
 * VendorBankRelationship — verified, validated payee bank-account
 * records for a vendor (or employee, or other counterparty). One vendor
 * may have multiple destinations (USD wire to a US bank, SAR transfer
 * to a Saudi bank).
 *
 * Validation states (`verificationState`) drive risk control: an
 * unverified destination cannot be used in a payment run beyond the
 * tenant's `unverifiedMaxAmount` cap.
 *
 * Modern twist over Bill.com / Tipalti:
 *   - `confidenceScore` is computed from how the destination was added:
 *     vendor self-submitted via portal + email-verified IBAN + matched
 *     to a recent inbound invoice = higher trust than admin-typed.
 *   - `microDepositResult` jsonb stores the two cents we sent for
 *     manual verification — auditable trail.
 */
@Model({
  tableName: 'acc_vendor_bank_relationships',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class VendorBankRelationship extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 60, unique: true },
    partnerId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    partnerKind: {
      type: 'enum',
      enumName: 'acc_vendor_bank_partner_kind_enum',
      enum: ['vendor', 'employee', 'investor', 'tax_authority', 'other'],
      required: true,
      default: 'vendor',
    },

    label: { type: 'string', length: 200 },                                     // 'Acme — USD operating'
    nickname: { type: 'string', length: 200 },

    // ─── Account details ──────────────────────────────────────────
    beneficiaryName: { type: 'string', required: true, length: 300 },
    accountNumber: { type: 'string', length: 100 },
    iban: { type: 'string', length: 50 },
    swiftBic: { type: 'string', length: 20 },
    routingNumber: { type: 'string', length: 50 },                              // US ABA / UK sort / NZ branch
    bankName: { type: 'string', length: 200 },
    bankCountryCode: { type: 'string', length: 2 },
    branchAddress: { type: 'jsonb' },
    intermediaryBank: { type: 'jsonb' },                                        // for SWIFT correspondent routes
    currencyCode: { type: 'string', length: 3 },

    accountKind: {
      type: 'enum',
      enumName: 'acc_vendor_bank_account_kind_enum',
      enum: ['checking', 'savings', 'business', 'savings_pool', 'mobile_wallet', 'crypto_address', 'card_payout'],
      default: 'checking',
    },
    walletAddress: { type: 'string', length: 200 },
    walletNetwork: { type: 'string', length: 60 },

    // ─── Verification ──────────────────────────────────────────────
    verificationState: {
      type: 'enum',
      enumName: 'acc_vendor_bank_verification_state_enum',
      enum: ['unverified', 'pending_micro_deposit', 'pending_document', 'pending_portal_confirmation', 'verified', 'verified_by_payment', 'flagged_mismatch', 'rejected'],
      required: true,
      default: 'unverified',
    },
    verifiedAt: { type: 'datetime' },
    verifiedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    confidenceScore: { type: 'decimal', precision: 5, scale: 4 },
    microDepositResult: { type: 'jsonb' },
    supportingDocumentIds: { type: 'jsonb' },                                    // [doc ids — IBAN letter / void cheque]

    // ─── Limits / control ─────────────────────────────────────────
    unverifiedMaxAmount: { type: 'decimal', precision: 24, scale: 6 },
    perTxnLimit: { type: 'decimal', precision: 24, scale: 6 },
    dailyLimit: { type: 'decimal', precision: 24, scale: 6 },
    isBlocked: { type: 'boolean', default: false },
    blockedReason: { type: 'string', length: 300 },

    // ─── Compliance ────────────────────────────────────────────────
    sanctionsScreenedAt: { type: 'datetime' },
    sanctionsScreenResult: {
      type: 'enum',
      enumName: 'acc_vendor_bank_sanctions_result_enum',
      enum: ['not_checked', 'clear', 'potential_match', 'confirmed_match'],
      default: 'not_checked',
    },
    sanctionsScreenDetails: { type: 'jsonb' },

    // ─── Use ───────────────────────────────────────────────────────
    isDefault: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true, required: true },
    addedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    addedVia: {
      type: 'enum',
      enumName: 'acc_vendor_bank_added_via_enum',
      enum: ['manual_admin', 'vendor_portal', 'document_request', 'imported', 'extracted_from_invoice', 'api'],
      default: 'manual_admin',
    },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['partnerId', 'isActive'] },
    { columns: ['iban'] },
    { columns: ['accountNumber'] },
    { columns: ['verificationState'] },
  ]
}
