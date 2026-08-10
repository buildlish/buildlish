import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'companies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  ai: {
    description: 'A company entity — can be an internal organization, customer, vendor, or partner. Central to all business relationships across CRM, Sales, HR, and Accounting.',
    module: 'base',
    nameField: 'name',
    summaryFields: ['name', 'code', 'type', 'status', 'industry', 'email', 'phone', 'annualRevenue', 'employeeCount'],
    prompts: {
      analyze: 'Provide a 360-degree view of this company: organizational structure, customer/vendor relationships, revenue, and cross-module activity.',
      health: 'Assess the health of this company relationship considering sales pipeline, order history, and communication frequency.',
    },
    fields: {
      code: { description: 'Unique company code', role: 'identifier' },
      name: { description: 'Company display name', role: 'name' },
      type: { description: 'Legal entity type', role: 'category' },
      status: { description: 'Whether the company is active', role: 'status' },
      industry: { description: 'Business industry sector', role: 'category' },
      annualRevenue: { description: 'Reported annual revenue', role: 'amount' },
      employeeCount: { description: 'Number of employees', role: 'metric' },
      email: { description: 'Primary contact email', role: 'identifier' },
      phone: { description: 'Primary phone number' },
      parentCompanyId: { description: 'Parent company for subsidiaries', role: 'reference' },
    },
  },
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

    defaultCurrencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id' } },
    defaultLanguageId: { type: 'uuid', reference: { table: 'languages', field: 'id' } },
    languageIds: { type: 'jsonb', domain: [['status', '=', 'active']] },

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
    // Departments owned by hrms.employees (`hr_departments` has its own
    // companyId FK); declared from that side so base stays standalone.
    branches: { type: 'hasMany', model: 'Branch', foreignKey: 'companyId' },
    defaultCurrency: { type: 'belongsTo', model: 'Currency', foreignKey: 'defaultCurrencyId' },
    defaultLanguage: { type: 'belongsTo', model: 'Language', foreignKey: 'defaultLanguageId' },
    themes: { type: 'hasMany', model: 'CompanyTheme', foreignKey: 'companyId' },
  }
}