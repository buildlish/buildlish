import { BaseModel, Model } from '@buildlish/core'

/**
 * GdprRetentionRule — declarative "how long do we keep X". Targets a
 * table (and optionally a row predicate), defines the retention
 * period, and the destruction method (hard delete, anonymise,
 * pseudonymise, archive cold). Wired into a nightly job that
 * enforces the rule and writes evidence into `audit`.
 */
@Model({ tableName: 'gdpr_retention_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class GdprRetentionRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    appliesToTable: { type: 'string', required: true, length: 100 },
    appliesToFieldName: { type: 'string', length: 100 },
    rowPredicateExpression: { type: 'string', length: 1000 },
    retentionPeriodKind: {
      type: 'enum', enumName: 'gdpr_retention_period_kind_enum',
      enum: ['fixed_days_from_creation', 'fixed_days_from_field_date', 'years_from_account_termination', 'until_contract_end_plus', 'statutory_minimum_period', 'until_legal_hold_lifted', 'indefinite_with_justification', 'on_consent_withdrawal', 'immediate'],
      required: true, default: 'fixed_days_from_creation',
    },
    retentionDays: { type: 'integer' },
    retentionYears: { type: 'integer' },
    afterRetentionAction: {
      type: 'enum', enumName: 'gdpr_retention_after_action_enum',
      enum: ['hard_delete', 'soft_delete', 'anonymise_in_place', 'pseudonymise_in_place', 'archive_cold', 'move_to_glacier', 'redact_specific_fields', 'export_then_delete', 'human_review_required'],
      required: true, default: 'hard_delete',
    },
    fieldsToRedactJson: { type: 'jsonb' },
    legalBasisJustification: { type: 'text' },
    statutoryReferenceUrl: { type: 'string', length: 500 },
    underLegalHold: { type: 'boolean', default: false },
    legalHoldReason: { type: 'string', length: 500 },
    legalHoldByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    legalHoldExpiresAt: { type: 'datetime' },
    cronSchedule: { type: 'string', length: 100 },
    lastRunAt: { type: 'datetime' },
    lastRunRecordsAffected: { type: 'integer', default: 0 },
    nextRunDueAt: { type: 'datetime' },
    notificationEmailsJson: { type: 'jsonb' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['appliesToTable', 'isActive'] },
    { columns: ['nextRunDueAt', 'isActive'] },
  ]
}
