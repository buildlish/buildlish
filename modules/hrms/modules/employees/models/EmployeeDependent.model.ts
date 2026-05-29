import { BaseModel, Model } from '@buildlish/core'

/**
 * Employee dependent — spouse, children, parents, domestic partner.
 * Drives benefits enrolment (insurance, education, family allowance),
 * tax exemption claims, and visa sponsorship.
 */
@Model({
  tableName: 'hr_employee_dependents',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeDependent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    relationshipType: {
      type: 'enum',
      enumName: 'hr_dependent_relationship_enum',
      enum: ['spouse', 'child', 'biological_parent', 'parent_in_law', 'step_child', 'foster_child', 'adopted_child', 'sibling', 'domestic_partner', 'guardian', 'other'],
      required: true,
    },
    firstName: { type: 'string', required: true, length: 100 },
    lastName: { type: 'string', length: 100 },
    middleName: { type: 'string', length: 100 },
    displayName: { type: 'string', length: 200 },

    dateOfBirth: { type: 'date' },
    gender: {
      type: 'enum',
      enumName: 'hr_dependent_gender_enum',
      enum: ['male', 'female', 'other', 'prefer_not_say'],
    },
    nationality: { type: 'string', length: 100 },
    nationalId: { type: 'string', length: 100 },
    passportNumber: { type: 'string', length: 100 },
    passportExpiry: { type: 'date' },

    isDisabled: { type: 'boolean', default: false },
    disabilityNote: { type: 'string', length: 300 },
    isDependent: { type: 'boolean', default: true },
    livesWithEmployee: { type: 'boolean', default: true },

    isEligibleForBenefits: { type: 'boolean', default: true },
    isCoveredByMedicalInsurance: { type: 'boolean', default: false },
    insurancePolicyNumber: { type: 'string', length: 100 },
    isCoveredByLifeInsurance: { type: 'boolean', default: false },
    isVisaSponsored: { type: 'boolean', default: false },
    visaExpiryDate: { type: 'date' },

    isTaxDependent: { type: 'boolean', default: false },
    taxExemptionCountryCode: { type: 'string', length: 5 },

    isEmergencyContact: { type: 'boolean', default: false },
    primaryPhone: { type: 'string', length: 60 },
    secondaryPhone: { type: 'string', length: 60 },
    email: { type: 'string', length: 200 },

    notes: { type: 'text' },
    state: {
      type: 'enum',
      enumName: 'hr_dependent_state_enum',
      enum: ['active', 'inactive', 'deceased', 'no_longer_dependent', 'archived'],
      default: 'active',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId'] },
    { columns: ['relationshipType'] },
    { columns: ['state'] },
  ]
}
