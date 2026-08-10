import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgEmission — a GHG inventory line item following the GHG Protocol.
 * Each row captures an activity (fuel burned, electricity purchased,
 * business travel…), the emission factor applied, and the resulting
 * CO2-equivalent, classified into Scope 1 / 2 / 3. This is the carbon
 * accounting core that feeds the environmental pillar of any report.
 */
@Model({
  tableName: 'esg_emissions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgEmission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    scope: {
      type: 'enum',
      enumName: 'esg_emission_scope_enum',
      enum: ['scope_1', 'scope_2', 'scope_3'],
      required: true,
    },
    category: { type: 'string' },
    activityType: { type: 'string' },
    activityValue: { type: 'decimal', precision: 18, scale: 4 },
    activityUnit: { type: 'string' },
    emissionFactor: { type: 'decimal', precision: 18, scale: 6 },
    emissionFactorUnit: { type: 'string' },
    emissionFactorSource: { type: 'string' },
    co2eKg: { type: 'decimal', precision: 18, scale: 3, default: 0 },
    period: { type: 'string', required: true },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    location: { type: 'string' },
    source: {
      type: 'enum',
      enumName: 'esg_emission_source_enum',
      enum: ['measured', 'calculated', 'estimated'],
      default: 'calculated',
    },
    status: {
      type: 'enum',
      enumName: 'esg_emission_status_enum',
      enum: ['draft', 'verified'],
      default: 'draft',
    },
    indicatorId: { type: 'uuid', ref: 'esg_indicators', onDelete: 'SET NULL' },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['scope'] },
    { columns: ['period'] },
    { columns: ['status'] },
    { columns: ['companyId'] },
    { columns: ['indicatorId'] },
  ]

  static relations = {
    indicator: { type: 'belongsTo', model: 'EsgIndicator', foreignKey: 'indicatorId' },
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  static actions = {
    recalculate: { label: 'Recalculate CO2e', method: 'recalculate', multi: true },
    verify: { label: 'Verify', method: 'verify', multi: true },
  }

  /** CO2e (kg) = activity value × emission factor. Best-effort; leaves
   *  the stored value untouched if inputs are missing. */
  static async recalculate(ids: string[]): Promise<{ message: string }> {
    let updated = 0
    for (const id of ids) {
      const row: any = await this.findById(id)
      if (!row) continue
      const av = Number(row.activityValue)
      const ef = Number(row.emissionFactor)
      if (!isNaN(av) && !isNaN(ef)) {
        await this.update(id, { co2eKg: av * ef })
        updated++
      }
    }
    return { message: `Recalculated CO2e for ${updated} line(s)` }
  }

  static async verify(ids: string[]): Promise<{ message: string }> {
    for (const id of ids) await this.update(id, { status: 'verified' })
    return { message: `${ids.length} emission line(s) verified` }
  }
}
