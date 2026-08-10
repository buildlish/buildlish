import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqApprovalRule — gate that forces a quote to halt for approval when
 * the configured outcome crosses a threshold (discount > 20%, margin
 * < 15%, non-standard payment terms, custom T&Cs, total > $X).
 * Cooperates with the platform `accounting-approvals` engine for the
 * actual routing — this row only defines the trigger condition.
 */
@Model({ tableName: 'cpq_approval_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class CpqApprovalRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    configuratorId: { type: 'uuid', reference: { table: 'cpq_configurators', field: 'id', onDelete: 'CASCADE' } },
    triggerKind: {
      type: 'enum', enumName: 'cpq_approval_rule_trigger_kind_enum',
      enum: ['discount_pct_above', 'discount_amount_above', 'margin_pct_below', 'unit_price_below', 'total_amount_above', 'custom_payment_terms', 'non_standard_warranty', 'non_standard_sla', 'free_addon_included', 'unlisted_product_added', 'overrides_standard_t_and_c', 'custom_expression'],
      required: true, default: 'discount_pct_above',
    },
    thresholdNumber: { type: 'decimal', precision: 18, scale: 4 },
    thresholdMarginPct: { type: 'decimal', precision: 5, scale: 2 },
    thresholdAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    triggerExpression: { type: 'text' },
    approverRole: {
      type: 'enum', enumName: 'cpq_approval_rule_approver_role_enum',
      enum: ['line_manager', 'sales_director', 'cfo', 'ceo', 'legal', 'product_manager', 'specific_user', 'committee'],
      default: 'sales_director',
    },
    specificApproverUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvalPolicyId: { type: 'uuid', reference: { table: 'acc_approval_policies', field: 'id', onDelete: 'SET NULL' } },
    requiresJustificationFromSeller: { type: 'boolean', default: true },
    autoApproveBelowThreshold: { type: 'boolean', default: false },
    notifyBccEmails: { type: 'jsonb' },
    priority: { type: 'integer', default: 100 },
    timesTriggered: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['configuratorId', 'isActive', 'priority'] },
    { columns: ['triggerKind'] },
  ]
}
