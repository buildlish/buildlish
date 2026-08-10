import { BaseModel, Model } from '@buildlish/core'

/**
 * MaintTeam — group of technicians responsible for a slice of equipment
 * (e.g. "CNC Shift A", "Facilities", "Fleet West"). Carries default
 * skills, on-call rotation, and lead technician.
 */
@Model({ tableName: 'maint_teams', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MaintTeam extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    teamKind: {
      type: 'enum', enumName: 'maint_team_kind_enum',
      enum: ['internal', 'contractor', 'external_vendor', 'mixed'],
      default: 'internal',
    },
    shift: {
      type: 'enum', enumName: 'maint_team_shift_enum',
      enum: ['day', 'evening', 'night', 'rotating', 'on_call', 'follow_the_sun', 'business_hours'],
      default: 'business_hours',
    },
    siteName: { type: 'string', length: 200 },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    leadTechnicianId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    memberEmployeeIdsJson: { type: 'jsonb' },
    requiredSkillsJson: { type: 'jsonb' },
    onCallRotationJson: { type: 'jsonb' },
    contactEmail: { type: 'string', length: 300 },
    contactPhone: { type: 'string', length: 50 },
    color: { type: 'color' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['shift', 'isActive'] },
    { columns: ['leadTechnicianId'] },
  ]
}
