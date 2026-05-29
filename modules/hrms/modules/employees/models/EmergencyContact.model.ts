import { BaseModel, Model } from '@buildlish/core'

/**
 * Emergency contact — who to call. Distinct from `EmployeeDependent`
 * because an emergency contact need not be a dependent (could be a
 * friend or neighbour). Multiple ranked contacts allowed.
 */
@Model({
  tableName: 'hr_emergency_contacts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmergencyContact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    sequence: { type: 'integer', default: 10 },
    isPrimary: { type: 'boolean', default: false },

    fullName: { type: 'string', required: true, length: 200 },
    relationshipType: {
      type: 'enum',
      enumName: 'hr_emergency_contact_relationship_enum',
      enum: ['spouse', 'partner', 'parent', 'sibling', 'child', 'in_law', 'friend', 'neighbour', 'roommate', 'colleague', 'other'],
      required: true,
    },
    relationshipDetail: { type: 'string', length: 200 },

    primaryPhone: { type: 'string', required: true, length: 60 },
    secondaryPhone: { type: 'string', length: 60 },
    workPhone: { type: 'string', length: 60 },
    email: { type: 'string', length: 200 },

    addressStreet: { type: 'string', length: 500 },
    addressCity: { type: 'string', length: 200 },
    addressState: { type: 'string', length: 200 },
    addressCountry: { type: 'string', length: 100 },
    addressPostalCode: { type: 'string', length: 30 },

    preferredLanguage: { type: 'string', length: 30 },
    bestTimeToReach: { type: 'string', length: 200 },
    consentToContact: { type: 'boolean', default: true },
    medicalConditionsToShare: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_emergency_contact_state_enum',
      enum: ['active', 'inactive', 'out_of_date', 'declined_contact', 'archived'],
      default: 'active',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'sequence'] },
    { columns: ['isPrimary'] },
  ]
}
