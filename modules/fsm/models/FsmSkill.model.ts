import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmSkill — taxonomy of technician skills required for work orders.
 * Technicians carry skill IDs; the dispatcher matches required skills
 * against the pool when assigning.
 */
@Model({ tableName: 'fsm_skills', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class FsmSkill extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    skillCategory: { type: 'string', length: 60 },
    parentSkillId: { type: 'uuid', reference: { table: 'fsm_skills', field: 'id', onDelete: 'SET NULL' } },
    requiresCertification: { type: 'boolean', default: false },
    certificationAuthority: { type: 'string', length: 200 },
    isActive: { type: 'boolean', default: true, required: true },
    sequence: { type: 'integer', default: 100 },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['skillCategory'] },
    { columns: ['parentSkillId'] },
  ]
}
