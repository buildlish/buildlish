import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'users',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class User extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    username: { type: 'string', required: true, unique: true, length: 50 },
    email: { type: 'email', required: true, unique: true },
    emailVerified: { type: 'boolean', default: false },
    emailVerifiedAt: { type: 'timestamptz' },

    password: { type: 'password', required: true },
    passwordChangedAt: { type: 'timestamptz' },
    passwordResetToken: { type: 'string' },
    passwordResetExpires: { type: 'timestamptz' },

    firstName: { type: 'string', required: true, length: 100 },
    lastName: { type: 'string', required: true, length: 100 },
    middleName: { type: 'string', length: 100 },
    displayName: { type: 'string', length: 200 },

    avatar: { type: 'text' },
    coverImage: { type: 'text' },

    phone: { type: 'phone' },
    phoneVerified: { type: 'boolean', default: false },
    alternatePhone: { type: 'phone' },

    dateOfBirth: { type: 'date' },
    gender: { type: 'enum', enumName: 'user_gender_enum', enum: ['male', 'female', 'other', 'prefer_not_to_say'], selection: [['male', 'Male'], ['female', 'Female'], ['other', 'Other'], ['prefer_not_to_say', 'Prefer not to say']] },

    nationality: { type: 'string', length: 2 },
    nationalId: { type: 'string', length: 50 },
    passportNumber: { type: 'string', length: 50 },

    status: {
      type: 'enum',
      enumName: 'user_status_enum',
      enum: ['active', 'inactive', 'suspended', 'pending', 'blocked'],
      default: 'pending'
    },

    type: {
      type: 'enum',
      enumName: 'user_type_enum',
      enum: ['employee', 'customer', 'vendor', 'partner', 'admin', 'system'],
      default: 'employee'
    },

    roles: { type: 'jsonb', default: [] },
    permissions: { type: 'jsonb', default: [] },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id' } },
    departmentId: { type: 'uuid', reference: { table: 'departments', field: 'id' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id' } },
    managerId: { type: 'uuid', reference: { table: 'users', field: 'id' } },

    employeeCode: { type: 'string', length: 50 },
    jobTitle: { type: 'string', length: 100 },
    jobLevel: { type: 'string', length: 50 },
    employmentType: {
      type: 'enum',
      enumName: 'user_employmenttype_enum',
      enum: ['full_time', 'part_time', 'contract', 'intern', 'consultant'],
      default: 'full_time'
    },
    hireDate: { type: 'date' },
    terminationDate: { type: 'date' },

    address: { type: 'jsonb' },
    emergencyContact: { type: 'jsonb' },

    languageId: { type: 'uuid', reference: { table: 'languages', field: 'id' } },
    timezoneId: { type: 'uuid', reference: { table: 'timezones', field: 'id' } },

    lastLoginAt: { type: 'timestamptz' },
    lastLoginIp: { type: 'inet' },
    loginCount: { type: 'integer', default: 0 },
    failedLoginAttempts: { type: 'integer', default: 0 },
    lockedUntil: { type: 'timestamptz' },

    twoFactorEnabled: { type: 'boolean', default: false },
    twoFactorSecret: { type: 'string' },
    twoFactorRecoveryCodes: { type: 'jsonb' },

    apiKeys: { type: 'jsonb' },
    webhooks: { type: 'jsonb' },

    preferences: { type: 'jsonb' },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['email'] },
    { columns: ['username'] },
    { columns: ['companyId'] },
    { columns: ['status'] },
    { columns: ['type'] },
    { columns: ['employeeCode'] },
    { columns: ['managerId'] }
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    department: { type: 'belongsTo', model: 'Department', foreignKey: 'departmentId' },
    branch: { type: 'belongsTo', model: 'Branch', foreignKey: 'branchId' },
    language: { type: 'belongsTo', model: 'Language', foreignKey: 'languageId' },
    timezone: { type: 'belongsTo', model: 'Timezone', foreignKey: 'timezoneId' },
    manager: { type: 'belongsTo', model: 'User', foreignKey: 'managerId' },
    subordinates: { type: 'hasMany', model: 'User', foreignKey: 'managerId' },
    sessions: { type: 'hasMany', model: 'Session', foreignKey: 'userId' },
    activities: { type: 'hasMany', model: 'Activity', foreignKey: 'userId' }
  }
}