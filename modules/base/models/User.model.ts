import { BaseModel, Model, hashPassword } from '@buildlish/core'

@Model({
  tableName: 'users',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  ai: {
    description: 'A system user — employee, customer, vendor, or admin. Central identity record linking to company, department, roles, and all user-assigned records across modules.',
    module: 'base',
    nameField: 'displayName',
    summaryFields: ['username', 'email', 'firstName', 'lastName', 'status', 'type', 'jobTitle', 'companyId', 'companyIds', 'departmentId'],
    fields: {
      username: { description: 'Unique login name', role: 'identifier' },
      email: { description: 'Email address for login and notifications', role: 'identifier' },
      firstName: { description: 'First name', role: 'name' },
      lastName: { description: 'Last name', role: 'name' },
      displayName: { description: 'Full display name', role: 'name' },
      status: { description: 'Account status', role: 'status' },
      type: { description: 'User category (employee, customer, etc.)', role: 'category' },
      jobTitle: { description: 'Job title or position' },
      companyId: { description: 'Primary (default) company the user is currently working in', role: 'reference' },
      companyIds: { description: 'All companies this user is allowed to access', role: 'reference' },
      departmentId: { description: 'Department assignment', role: 'reference' },
      managerId: { description: 'Direct manager', role: 'reference' },
      password: { hidden: true },
      passwordResetToken: { hidden: true },
      twoFactorSecret: { hidden: true },
      twoFactorRecoveryCodes: { hidden: true },
      apiKeys: { hidden: true },
    },
  },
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
    passwordResetToken: { type: 'string', length: 255 },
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
      // Matches Company / Branch / Department conventions — new users
      // can sign in immediately. Tenants that want a manual approval
      // flow override on create or via workflow (status='pending').
      default: 'active',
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
    companyIds: { type: 'jsonb', default: [] },
    // Soft link to hrms.employees / hr_departments. No FK constraint:
    // base loads before hrms, so the constraint would fail at boot. The
    // value is still a uuid + UI binds it via the hr_departments lookup.
    departmentId: { type: 'uuid' },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id' } },
    managerId: { type: 'uuid', reference: { table: 'users', field: 'id' } },

    delegateToUserId: { type: 'uuid', reference: { table: 'users', field: 'id' } },
    delegateUntil: { type: 'timestamptz' },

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
    twoFactorSecret: { type: 'string', length: 255 },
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

  /** Auto-hash password on create so UI-created users can log in */
  static async beforeCreate(data: Record<string, any>): Promise<Record<string, any>> {
    if (data.password && !data.password.startsWith('$2')) {
      data.password = await hashPassword(data.password)
    }
    return data
  }

  /** Auto-hash password on update if it was changed (not already a bcrypt hash) */
  static async beforeUpdate(id: string, data: Record<string, any>): Promise<Record<string, any>> {
    if (data.password && !data.password.startsWith('$2')) {
      data.password = await hashPassword(data.password)
    }
    return data
  }

  static actions = {
    change_password: {
      label: 'Change Password',
      method: 'change_password',
      multi: false,
    },
  }

  /** Opens a wizard to set a new password */
  static async change_password(_ids: string[]) {
    return {
      effect: 'wizard',
      title: 'Change Password',
      size: 'sm',
      fields: {
        newPassword: { type: 'password', string: 'New Password', required: true },
        confirmPassword: { type: 'password', string: 'Confirm Password', required: true },
      },
      onSubmit: 'apply_password',
    }
  }

  /** Applies the new password from the wizard */
  static async apply_password(ids: string[], params: Record<string, any>) {
    const { newPassword, confirmPassword } = params
    if (!newPassword || newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters')
    }
    if (newPassword !== confirmPassword) {
      throw new Error('Passwords do not match')
    }
    const hashed = await hashPassword(newPassword)
    for (const id of ids) {
      await User.update(id, { password: hashed, passwordChangedAt: new Date().toISOString() })
    }
    return {
      effect: 'notification',
      type: 'success',
      message: 'Password changed successfully',
    }
  }

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    // Department relation lives in hrms.employees; cross-app relation
    // declared from the consumer side (Employee.userId) instead.
    branch: { type: 'belongsTo', model: 'Branch', foreignKey: 'branchId' },
    language: { type: 'belongsTo', model: 'Language', foreignKey: 'languageId' },
    timezone: { type: 'belongsTo', model: 'Timezone', foreignKey: 'timezoneId' },
    manager: { type: 'belongsTo', model: 'User', foreignKey: 'managerId' },
    subordinates: { type: 'hasMany', model: 'User', foreignKey: 'managerId' },
    sessions: { type: 'hasMany', model: 'Session', foreignKey: 'userId' },
    activities: { type: 'hasMany', model: 'Activity', foreignKey: 'userId' }
  }
}