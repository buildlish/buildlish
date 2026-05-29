import { BaseModel, Model } from '@buildlish/core'

/**
 * Followup Action — dunning automation rule.
 *
 * A workflow ladder triggered by overdue PaymentScheduleLines:
 *
 *   Day 1 overdue   → friendly email reminder
 *   Day 15 overdue  → firmer email + late-fee warning
 *   Day 30 overdue  → email + late fee applied + phone call task
 *   Day 60 overdue  → final notice email + account hold
 *   Day 90 overdue  → escalate to collections / legal
 *
 * Each level can:
 *   - send email (template)
 *   - send SMS
 *   - create a Task / Activity for AR staff
 *   - apply a late fee (creates a new InvoiceLine on a follow-up debit note)
 *   - block new sales for the customer
 *   - escalate to next level after N days
 *
 * Runs via cron: every morning the engine scans PaymentScheduleLine
 * where state IN ('pending','partial','overdue') AND dueDate < today,
 * compares each line's followupLevel to the rules, and fires the next
 * action whose `daysAfterDue` threshold has been crossed.
 */
@Model({
  tableName: 'acc_followup_actions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FollowupAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60 },
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Membership in a ladder — multiple actions form a chain.
    ladderCode: { type: 'string', length: 60 },                            // 'standard' / 'vip' / 'gov'
    level: { type: 'integer', required: true },                            // ladder sequence (1, 2, 3, ...)

    // ── Trigger threshold ──────────────────────────────────────────
    daysAfterDue: { type: 'integer', required: true },
    minOverdueAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    currencyCode: { type: 'string', length: 3 },

    // Filters — apply only when partner matches these
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    partnerCategoryIds: { type: 'jsonb' },                                 // restrict to certain customer groups
    excludePartnerCategoryIds: { type: 'jsonb' },

    // ── Actions ────────────────────────────────────────────────────
    sendEmail: { type: 'boolean', default: true },
    emailTemplateCode: { type: 'string', length: 100 },
    emailCcOurs: { type: 'string', length: 200 },                          // CC to a collections inbox

    sendSms: { type: 'boolean', default: false },
    smsTemplateCode: { type: 'string', length: 100 },

    createActivity: { type: 'boolean', default: false },
    activityType: { type: 'string', length: 60 },                          // 'call' | 'meeting' | 'task'
    activitySummary: { type: 'string', length: 200 },
    activityAssigneeRoleId: { type: 'uuid', reference: { table: 'roles', field: 'id', onDelete: 'SET NULL' } },

    applyLateFee: { type: 'boolean', default: false },
    lateFeePercent: { type: 'decimal', precision: 6, scale: 3 },           // e.g. 1.5 = 1.5% per period
    lateFeeFixedAmount: { type: 'decimal', precision: 24, scale: 6 },
    lateFeeAccountPurpose: { type: 'string', length: 60, default: 'other_revenue' },

    lateFeeAccountPurposeId: { type: 'uuid', reference: { table: 'acc_account_purposes', field: 'id', onDelete: 'SET NULL' } },

    blockNewSales: { type: 'boolean', default: false },                    // sets partner.creditHold
    escalateToCollections: { type: 'boolean', default: false },
    escalateAssigneeId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // PDF statement attached automatically
    attachStatement: { type: 'boolean', default: true },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['ladderCode', 'level'] },
    { columns: ['isActive', 'daysAfterDue'] },
  ]
}
