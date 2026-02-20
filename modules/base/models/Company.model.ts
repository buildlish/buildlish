import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'companies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false
})
export class Company extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, unique: true, length: 20 },
    name: { type: 'string', required: true, length: 200, translate: true },
    legalName: { type: 'string', length: 200 },
    tradeName: { type: 'string', length: 200 },

    registrationNumber: { type: 'string', length: 50 },
    taxId: { type: 'string', length: 50 },
    vatNumber: { type: 'string', length: 50 },

    type: {
      type: 'enum',
      enumName: 'company_type_enum',
      enum: ['corporation', 'llc', 'partnership', 'sole_proprietorship', 'nonprofit', 'government'],
      selection: [['corporation', 'Corporation'], ['llc', 'LLC'], ['partnership', 'Partnership'], ['sole_proprietorship', 'Sole Proprietorship'], ['nonprofit', 'Non-Profit'], ['government', 'Government']],
      default: 'corporation'
    },

    status: {
      type: 'enum',
      enumName: 'company_status_enum',
      enum: ['active', 'inactive', 'suspended', 'dissolved'],
      default: 'active'
    },

    industry: { type: 'string', length: 100 },
    employeeCount: { type: 'integer' },
    annualRevenue: { type: 'decimal', precision: 15, scale: 2 },
    fiscalYearEnd: { type: 'string', length: 5 },

    website: { type: 'url' },
    email: { type: 'email' },
    phone: { type: 'phone' },
    fax: { type: 'string', length: 20 },

    logo: { type: 'text' },
    favicon: { type: 'text' },

    address: { type: 'jsonb' },
    billingAddress: { type: 'jsonb' },
    shippingAddress: { type: 'jsonb' },

    defaultCurrency: { type: 'string', length: 3, default: 'USD' },
    currencies: { type: 'array', arrayType: 'string' },

    defaultLanguage: { type: 'string', length: 5, default: 'en-US' },
    languages: { type: 'array', arrayType: 'string' },

    timezone: { type: 'string', length: 50, default: 'UTC' },
    dateFormat: { type: 'string', length: 20, default: 'YYYY-MM-DD' },
    timeFormat: { type: 'string', length: 20, default: 'HH:mm:ss' },

    parentCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id' } },

    bankAccounts: { type: 'jsonb' },
    socialMedia: { type: 'jsonb' },

    settings: { type: 'jsonb' },
    features: { type: 'jsonb' },
    metadata: { type: 'jsonb' },

    foundedDate: { type: 'date' },
    incorporationDate: { type: 'date' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['name'] },
    { columns: ['taxId'] },
    { columns: ['status'] },
    { columns: ['parentCompanyId'] }
  ]

  static relations = {
    users: { type: 'hasMany', model: 'User', foreignKey: 'companyId' },
    subsidiaries: { type: 'hasMany', model: 'Company', foreignKey: 'parentCompanyId' },
    parentCompany: { type: 'belongsTo', model: 'Company', foreignKey: 'parentCompanyId' },
    departments: { type: 'hasMany', model: 'Department', foreignKey: 'companyId' },
    branches: { type: 'hasMany', model: 'Branch', foreignKey: 'companyId' }
  }
}