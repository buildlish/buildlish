import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgEntry — a single periodic measurement of an indicator (the data
 * point). Carries the value for a reporting period, its evidence/source,
 * and a verification workflow (draft → submitted → verified) so audited
 * disclosures can distinguish assured data from self-reported.
 */
@Model({
  tableName: 'esg_entries',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string' },
    indicatorId: { type: 'uuid', ref: 'esg_indicators', required: true, onDelete: 'CASCADE' },
    period: { type: 'string', required: true },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    value: { type: 'decimal', precision: 18, scale: 4 },
    unit: { type: 'string' },
    location: { type: 'string' },
    dataSource: { type: 'string' },
    methodology: {
      type: 'enum',
      enumName: 'esg_entry_methodology_enum',
      enum: ['measured', 'calculated', 'estimated', 'third_party'],
      default: 'measured',
    },
    status: {
      type: 'enum',
      enumName: 'esg_entry_status_enum',
      enum: ['draft', 'submitted', 'verified', 'rejected'],
      default: 'draft',
    },
    verifiedById: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    verifiedAt: { type: 'timestamptz' },
    evidenceUrl: { type: 'url' },
    notes: { type: 'text' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['indicatorId'] },
    { columns: ['period'] },
    { columns: ['status'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    indicator: { type: 'belongsTo', model: 'EsgIndicator', foreignKey: 'indicatorId' },
    verifiedBy: { type: 'belongsTo', model: 'User', foreignKey: 'verifiedById' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  static actions = {
    submit: { label: 'Submit', method: 'submit', multi: true },
    verify: { label: 'Verify', method: 'verify', multi: true },
    reject: { label: 'Reject', method: 'reject', multi: true },
  }

  static async submit(ids: string[]): Promise<{ effect?: string; message: string }> {
    for (const id of ids) await this.update(id, { status: 'submitted' })
    return { message: `${ids.length} entr${ids.length === 1 ? 'y' : 'ies'} submitted for verification` }
  }

  static async verify(ids: string[]): Promise<{ effect?: string; message: string }> {
    for (const id of ids) await this.update(id, { status: 'verified', verifiedAt: new Date().toISOString() })
    return { effect: 'rainbow_man', message: `${ids.length} entr${ids.length === 1 ? 'y' : 'ies'} verified` }
  }

  static async reject(ids: string[]): Promise<{ message: string }> {
    for (const id of ids) await this.update(id, { status: 'rejected' })
    return { message: `${ids.length} entr${ids.length === 1 ? 'y' : 'ies'} rejected` }
  }
}
