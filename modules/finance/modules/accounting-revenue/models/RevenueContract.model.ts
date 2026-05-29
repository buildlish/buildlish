import { BaseModel, Model } from '@buildlish/core'

/**
 * RevenueContract — the ASC 606 contract: an enforceable agreement
 * with a customer for goods/services. Holds the total transaction
 * price and the variable-consideration / discount machinery.
 *
 *   - Detached from Invoice so one contract can bill across multiple
 *     invoices (annual contract, monthly invoices) without contortions.
 *   - `modifications` (jsonb) records every contract modification with
 *     its accounting treatment (cumulative catch-up vs prospective)
 *     so the auditor sees the trail.
 */
@Model({
  tableName: 'acc_revenue_contracts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RevenueContract extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // REV-2026-00001
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    customerId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    contractKind: {
      type: 'enum',
      enumName: 'acc_revenue_contract_kind_enum',
      enum: ['subscription', 'project', 'one_time_sale', 'usage_based', 'milestone', 'service', 'hybrid'],
      required: true,
      default: 'subscription',
    },

    // ─── Dates ──────────────────────────────────────────────────────
    signedAt: { type: 'date' },
    effectiveDate: { type: 'date', required: true },
    expirationDate: { type: 'date' },
    autoRenew: { type: 'boolean', default: false },
    renewalTermMonths: { type: 'integer' },

    // ─── Money ──────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    transactionPrice: { type: 'decimal', precision: 24, scale: 6, required: true },
    variableConsideration: { type: 'decimal', precision: 24, scale: 6, default: '0' },        // estimated discount/rebate
    constraintAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },             // ASC 606 constraint on variable
    estimatedTotalConsideration: { type: 'decimal', precision: 24, scale: 6 },
    financingComponent: { type: 'decimal', precision: 24, scale: 6 },                          // significant financing component carve-out

    recognizedToDate: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    deferredBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    unbilledBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },               // contract asset

    // ─── GL accounts ────────────────────────────────────────────────
    revenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    deferredRevenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    contractAssetAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    receivableAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_revenue_contract_state_enum',
      enum: ['draft', 'pending_signature', 'active', 'modified', 'paused', 'completed', 'terminated_early', 'cancelled'],
      required: true,
      default: 'draft',
    },
    terminatedAt: { type: 'datetime' },
    terminationReason: { type: 'string', length: 300 },

    // ─── Linkage ────────────────────────────────────────────────────
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    parentContractId: { type: 'uuid', reference: { table: 'acc_revenue_contracts', field: 'id', onDelete: 'SET NULL' } },        // for amendments / renewals

    // ─── Modifications (immutable log) ──────────────────────────────
    modifications: { type: 'jsonb' },
    /**
     * [{ effectiveDate, kind: 'add_obligation'|'change_price'|'extend_term'|...,
     *    treatment: 'cumulative_catchup'|'prospective'|'separate_contract',
     *    deltaTransactionPrice, addedObligationIds, journalEntryId, note }]
     */

    // ─── Audit ──────────────────────────────────────────────────────
    accountOwnerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['customerId', 'state'] },
    { columns: ['state'] },
    { columns: ['effectiveDate', 'expirationDate'] },
    { columns: ['salesOrderId'] },
  ]
}
