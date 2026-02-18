import { logger } from '@tedred/core'
import { Express } from 'express'

// Export all models
export * from './models'

// Export services
export * from './src/services'
export * from './src/routes'
export * from './src/middleware'

// Module initialization
export class BaseModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🚀 Initializing Base module...')

      // Register all models first
      const { registerBaseModels } = await import('./models/index.js')
      await registerBaseModels()

      // Use the new automatic table creation system from BaseModel
      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Base module initialized successfully with automatic table creation')
    } catch (error) {
      logger.error('❌ Failed to initialize Base module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) {
      return
    }

    if (!this.initialized) {
      await this.initialize()
    }

    try {
      logger.info('🚀 Generating automatic APIs for all models...')

      const { AutoApiGenerator } = await import('@tedred/core')

      await AutoApiGenerator.generateAllApis(app, {
        prefix: '/api',
        enableCors: true,
        enableValidation: true,
        enableAuth: false,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })

      this.apisGenerated = true
      logger.info('✅ Automatic APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding base module data...')

    // Seed default languages
    await this.seedLanguages()

    // Seed default currencies
    await this.seedCurrencies()

    // Seed countries
    await this.seedCountries()

    // Seed default menus
    await this.seedMenus()

    // Seed default views
    await this.seedViews()

    logger.info('Base module data seeded successfully')
  }

  private static async seedLanguages(): Promise<void> {
    const { Language } = await import('./models/Language.model.js')

    const languages = [
      { code: 'en', name: 'English', isActive: true, isDefault: true },
      { code: 'es', name: 'Spanish', isActive: true, isDefault: false },
      { code: 'fr', name: 'French', isActive: true, isDefault: false },
      { code: 'de', name: 'German', isActive: true, isDefault: false },
      { code: 'it', name: 'Italian', isActive: true, isDefault: false },
      { code: 'pt', name: 'Portuguese', isActive: true, isDefault: false },
      { code: 'zh', name: 'Chinese', isActive: true, isDefault: false },
      { code: 'ja', name: 'Japanese', isActive: true, isDefault: false },
      { code: 'ko', name: 'Korean', isActive: true, isDefault: false },
      { code: 'ar', name: 'Arabic', isActive: true, isDefault: false },
      { code: 'ru', name: 'Russian', isActive: true, isDefault: false },
      { code: 'hi', name: 'Hindi', isActive: true, isDefault: false }
    ]

    for (const language of languages) {
      await Language.create(language).catch(() => {})
    }
  }

  private static async seedCurrencies(): Promise<void> {
    const { Currency } = await import('./models/Currency.model.js')

    const currencies = [
      { code: 'USD', name: 'US Dollar', symbol: '$', isActive: true, isDefault: true, exchangeRate: 1.0 },
      { code: 'EUR', name: 'Euro', symbol: '€', isActive: true, isDefault: false, exchangeRate: 0.85 },
      { code: 'GBP', name: 'British Pound', symbol: '£', isActive: true, isDefault: false, exchangeRate: 0.73 },
      { code: 'JPY', name: 'Japanese Yen', symbol: '¥', isActive: true, isDefault: false, exchangeRate: 110.0 },
      { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', isActive: true, isDefault: false, exchangeRate: 1.25 },
      { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', isActive: true, isDefault: false, exchangeRate: 1.35 },
      { code: 'CHF', name: 'Swiss Franc', symbol: 'Fr', isActive: true, isDefault: false, exchangeRate: 0.92 },
      { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', isActive: true, isDefault: false, exchangeRate: 6.45 },
      { code: 'INR', name: 'Indian Rupee', symbol: '₹', isActive: true, isDefault: false, exchangeRate: 74.0 }
    ]

    for (const currency of currencies) {
      await Currency.create(currency).catch(() => {})
    }
  }

  private static async seedCountries(): Promise<void> {
    const { Country } = await import('./models/Country.model.js')

    const countries = [
      { code: 'US', name: 'United States', isActive: true },
      { code: 'CA', name: 'Canada', isActive: true },
      { code: 'GB', name: 'United Kingdom', isActive: true },
      { code: 'FR', name: 'France', isActive: true },
      { code: 'DE', name: 'Germany', isActive: true },
      { code: 'IT', name: 'Italy', isActive: true },
      { code: 'ES', name: 'Spain', isActive: true },
      { code: 'PT', name: 'Portugal', isActive: true },
      { code: 'NL', name: 'Netherlands', isActive: true },
      { code: 'BE', name: 'Belgium', isActive: true },
      { code: 'CH', name: 'Switzerland', isActive: true },
      { code: 'AT', name: 'Austria', isActive: true },
      { code: 'SE', name: 'Sweden', isActive: true },
      { code: 'NO', name: 'Norway', isActive: true },
      { code: 'DK', name: 'Denmark', isActive: true },
      { code: 'FI', name: 'Finland', isActive: true },
      { code: 'PL', name: 'Poland', isActive: true },
      { code: 'CZ', name: 'Czech Republic', isActive: true },
      { code: 'HU', name: 'Hungary', isActive: true },
      { code: 'RO', name: 'Romania', isActive: true },
      { code: 'BG', name: 'Bulgaria', isActive: true },
      { code: 'HR', name: 'Croatia', isActive: true },
      { code: 'SI', name: 'Slovenia', isActive: true },
      { code: 'SK', name: 'Slovakia', isActive: true },
      { code: 'LT', name: 'Lithuania', isActive: true },
      { code: 'LV', name: 'Latvia', isActive: true },
      { code: 'EE', name: 'Estonia', isActive: true },
      { code: 'IE', name: 'Ireland', isActive: true },
      { code: 'GR', name: 'Greece', isActive: true },
      { code: 'CY', name: 'Cyprus', isActive: true },
      { code: 'MT', name: 'Malta', isActive: true },
      { code: 'LU', name: 'Luxembourg', isActive: true },
      { code: 'JP', name: 'Japan', isActive: true },
      { code: 'CN', name: 'China', isActive: true },
      { code: 'KR', name: 'South Korea', isActive: true },
      { code: 'IN', name: 'India', isActive: true },
      { code: 'AU', name: 'Australia', isActive: true },
      { code: 'NZ', name: 'New Zealand', isActive: true },
      { code: 'BR', name: 'Brazil', isActive: true },
      { code: 'MX', name: 'Mexico', isActive: true },
      { code: 'AR', name: 'Argentina', isActive: true },
      { code: 'CL', name: 'Chile', isActive: true },
      { code: 'CO', name: 'Colombia', isActive: true },
      { code: 'PE', name: 'Peru', isActive: true },
      { code: 'VE', name: 'Venezuela', isActive: true },
      { code: 'UY', name: 'Uruguay', isActive: true },
      { code: 'PY', name: 'Paraguay', isActive: true },
      { code: 'BO', name: 'Bolivia', isActive: true },
      { code: 'EC', name: 'Ecuador', isActive: true },
      { code: 'GY', name: 'Guyana', isActive: true },
      { code: 'SR', name: 'Suriname', isActive: true },
      { code: 'RU', name: 'Russia', isActive: true },
      { code: 'UA', name: 'Ukraine', isActive: true },
      { code: 'BY', name: 'Belarus', isActive: true },
      { code: 'MD', name: 'Moldova', isActive: true },
      { code: 'GE', name: 'Georgia', isActive: true },
      { code: 'AM', name: 'Armenia', isActive: true },
      { code: 'AZ', name: 'Azerbaijan', isActive: true },
      { code: 'KZ', name: 'Kazakhstan', isActive: true },
      { code: 'UZ', name: 'Uzbekistan', isActive: true },
      { code: 'TM', name: 'Turkmenistan', isActive: true },
      { code: 'KG', name: 'Kyrgyzstan', isActive: true },
      { code: 'TJ', name: 'Tajikistan', isActive: true },
      { code: 'AF', name: 'Afghanistan', isActive: true },
      { code: 'PK', name: 'Pakistan', isActive: true },
      { code: 'BD', name: 'Bangladesh', isActive: true },
      { code: 'LK', name: 'Sri Lanka', isActive: true },
      { code: 'NP', name: 'Nepal', isActive: true },
      { code: 'BT', name: 'Bhutan', isActive: true },
      { code: 'MV', name: 'Maldives', isActive: true },
      { code: 'TH', name: 'Thailand', isActive: true },
      { code: 'VN', name: 'Vietnam', isActive: true },
      { code: 'LA', name: 'Laos', isActive: true },
      { code: 'KH', name: 'Cambodia', isActive: true },
      { code: 'MM', name: 'Myanmar', isActive: true },
      { code: 'MY', name: 'Malaysia', isActive: true },
      { code: 'SG', name: 'Singapore', isActive: true },
      { code: 'ID', name: 'Indonesia', isActive: true },
      { code: 'PH', name: 'Philippines', isActive: true },
      { code: 'BN', name: 'Brunei', isActive: true },
      { code: 'TL', name: 'East Timor', isActive: true },
      { code: 'ZA', name: 'South Africa', isActive: true }
    ]

    for (const country of countries) {
      await Country.create(country).catch(() => {})
    }
  }

  private static async seedMenus(): Promise<void> {
    const { Menu } = await import('./models/Menu.model.js')

    // Helper: create menu if code doesn't already exist
    const upsertMenu = async (data: any) => {
      const existing = await Menu.findOne({ code: data.code }).catch(() => null)
      if (!existing) {
        return await Menu.create(data).catch(() => null)
      }
      return existing
    }

    // Top-level menus
    const dashboard = await upsertMenu({
      name: 'Dashboard', code: 'dashboard', sequence: 1, level: 0,
      type: 'menu', action_type: 'view', icon: 'layout-dashboard',
      model: 'Dashboard', view_type: 'dashboard', is_active: true
    })

    const masterData = await upsertMenu({
      name: 'Master Data', code: 'master', sequence: 10, level: 0,
      type: 'group', icon: 'database', is_active: true
    })

    const settingsGroup = await upsertMenu({
      name: 'Settings', code: 'settings_group', sequence: 100, level: 0,
      type: 'group', icon: 'settings', is_active: true
    })

    // Master Data children
    const masterChildren = [
      { name: 'Companies', code: 'companies', model: 'Company', view_id: 'company.list', view_type: 'list', icon: 'building', sequence: 1 },
      { name: 'Users', code: 'users', model: 'User', view_id: 'user.list', view_type: 'list', icon: 'users', sequence: 2 },
      { name: 'Departments', code: 'departments', model: 'Department', view_id: 'department.list', view_type: 'list', icon: 'git-branch', sequence: 3 },
      { name: 'Branches', code: 'branches', model: 'Branch', view_id: 'branch.list', view_type: 'list', icon: 'map-pin', sequence: 4 },
      { name: 'Currencies', code: 'currencies', model: 'Currency', view_id: 'currency.list', view_type: 'list', icon: 'circle-dollar-sign', sequence: 5 },
      { name: 'Languages', code: 'languages', model: 'Language', view_id: 'language.list', view_type: 'list', icon: 'globe', sequence: 6 },
      { name: 'Countries', code: 'countries', model: 'Country', view_id: 'country.list', view_type: 'list', icon: 'flag', sequence: 7 },
      { name: 'States', code: 'states', model: 'State', view_id: 'state.list', view_type: 'list', icon: 'map', sequence: 8 },
      { name: 'Cities', code: 'cities', model: 'City', view_id: 'city.list', view_type: 'list', icon: 'landmark', sequence: 9 },
    ]

    for (const child of masterChildren) {
      await upsertMenu({
        ...child,
        parent_id: (masterData as any)?.id,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // Settings children
    const settingsChildren = [
      { name: 'Configuration', code: 'config', model: 'Config', view_id: 'config.list', view_type: 'list', icon: 'wrench', sequence: 1 },
      { name: 'Settings', code: 'settings', model: 'Setting', view_id: 'settings.list', view_type: 'list', icon: 'sliders-horizontal', sequence: 2 },
      { name: 'Sequences', code: 'sequences', model: 'Sequence', view_id: 'sequence.list', view_type: 'list', icon: 'hash', sequence: 3 },
      { name: 'Actions', code: 'actions', model: 'Action', view_id: 'action.list', view_type: 'list', icon: 'zap', sequence: 4 },
      { name: 'Activities', code: 'activities', model: 'Activity', view_id: 'activity.list', view_type: 'list', icon: 'activity', sequence: 5 },
      { name: 'Sessions', code: 'sessions', model: 'Session', view_id: 'session.list', view_type: 'list', icon: 'monitor', sequence: 6 },
    ]

    for (const child of settingsChildren) {
      await upsertMenu({
        ...child,
        parent_id: (settingsGroup as any)?.id,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }
  }

  private static async seedViews(): Promise<void> {
    const { View } = await import('./models/View.model.js')

    // Use createOrUpdate for idempotent seeding
    const upsertView = async (data: any) => {
      await View.createOrUpdate(data).catch(() => {})
    }

    // ── Company Views ──
    await upsertView({
      id: 'company.list', name: 'Companies', model: 'Company', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'company.list', name: 'Companies', type: 'list', model: 'Company',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          type: { type: 'selection', string: 'Type', selection: [['corporation','Corporation'],['llc','LLC'],['partnership','Partnership'],['sole_proprietorship','Sole Proprietorship'],['nonprofit','Non-Profit'],['government','Government']] },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['dissolved','Dissolved']] },
          industry: { type: 'string', string: 'Industry' },
          email: { type: 'email', string: 'Email' },
          phone: { type: 'phone', string: 'Phone' },
          website: { type: 'url', string: 'Website' },
        },
        search: true, create: true, edit: true, delete: true,
        filters: [
          { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
          { id: 'inactive', name: 'Inactive', domain: [['status','=','inactive']] },
          { id: 'all', name: 'All', domain: [] },
        ],
        orderBy: ['name'], limit: 20,
      }
    })

    await upsertView({
      id: 'company.form', name: 'Company', model: 'Company', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'company.form', name: 'Company', type: 'form', model: 'Company', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          name: { type: 'string', string: 'Company Name', required: true },
          legalName: { type: 'string', string: 'Legal Name' },
          tradeName: { type: 'string', string: 'Trade Name' },
          type: { type: 'selection', string: 'Type', required: true, selection: [['corporation','Corporation'],['llc','LLC'],['partnership','Partnership'],['sole_proprietorship','Sole Proprietorship'],['nonprofit','Non-Profit'],['government','Government']] },
          status: { type: 'selection', string: 'Status', required: true, selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['dissolved','Dissolved']] },
          registrationNumber: { type: 'string', string: 'Registration Number' },
          taxId: { type: 'string', string: 'Tax ID' },
          vatNumber: { type: 'string', string: 'VAT Number' },
          industry: { type: 'string', string: 'Industry' },
          employeeCount: { type: 'integer', string: 'Employee Count' },
          annualRevenue: { type: 'decimal', string: 'Annual Revenue' },
          fiscalYearEnd: { type: 'string', string: 'Fiscal Year End' },
          website: { type: 'url', string: 'Website' },
          email: { type: 'email', string: 'Email' },
          phone: { type: 'phone', string: 'Phone' },
          fax: { type: 'string', string: 'Fax' },
          defaultCurrency: { type: 'string', string: 'Default Currency' },
          defaultLanguage: { type: 'string', string: 'Default Language' },
          timezone: { type: 'string', string: 'Timezone' },
          foundedDate: { type: 'date', string: 'Founded Date' },
          incorporationDate: { type: 'date', string: 'Incorporation Date' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'name', 'legalName', 'tradeName', 'type', 'status'] }
          ],
          tabs: [
            { name: 'General', groups: [
              { string: 'Business', columns: 2, fields: ['industry', 'employeeCount', 'annualRevenue', 'fiscalYearEnd'] },
              { string: 'Dates', columns: 2, fields: ['foundedDate', 'incorporationDate'] },
            ]},
            { name: 'Contact', groups: [
              { columns: 2, fields: ['email', 'phone', 'fax', 'website'] },
            ]},
            { name: 'Settings', groups: [
              { string: 'Legal', columns: 2, fields: ['registrationNumber', 'taxId', 'vatNumber'] },
              { string: 'Defaults', columns: 2, fields: ['defaultCurrency', 'defaultLanguage', 'timezone'] },
            ]},
          ],
        },
      }
    })

    // ── User Views ──
    await upsertView({
      id: 'user.list', name: 'Users', model: 'User', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'user.list', name: 'Users', type: 'list', model: 'User',
        fields: {
          username: { type: 'string', string: 'Username' },
          email: { type: 'email', string: 'Email' },
          displayName: { type: 'string', string: 'Display Name' },
          type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['employee','Employee'],['customer','Customer'],['vendor','Vendor'],['partner','Partner'],['admin','Admin'],['system','System']] },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['pending','Pending'],['blocked','Blocked']] },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
          departmentId: { type: 'many2one', string: 'Department', relation: 'departments' },
          jobTitle: { type: 'string', string: 'Job Title' },
          lastLoginAt: { type: 'datetime', string: 'Last Login' },
        },
        search: true, create: true, edit: true, delete: true,
        filters: [
          { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
          { id: 'inactive', name: 'Inactive', domain: [['status','=','inactive']] },
          { id: 'employees', name: 'Employees', domain: [['type','=','employee']] },
          { id: 'admins', name: 'Admins', domain: [['type','=','admin']] },
          { id: 'all', name: 'All', domain: [] },
        ],
        orderBy: ['displayName'], limit: 20,
      }
    })

    await upsertView({
      id: 'user.form', name: 'User', model: 'User', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'user.form', name: 'User', type: 'form', model: 'User', edit: true,
        fields: {
          username: { type: 'string', string: 'Username', required: true },
          email: { type: 'email', string: 'Email', required: true },
          password: { type: 'password', string: 'Password', required: true },
          firstName: { type: 'string', string: 'First Name', required: true },
          lastName: { type: 'string', string: 'Last Name', required: true },
          middleName: { type: 'string', string: 'Middle Name' },
          displayName: { type: 'string', string: 'Display Name' },
          phone: { type: 'phone', string: 'Phone' },
          alternatePhone: { type: 'phone', string: 'Alternate Phone' },
          dateOfBirth: { type: 'date', string: 'Date of Birth' },
          gender: { type: 'selection', string: 'Gender', selection: [['male','Male'],['female','Female'],['other','Other'],['prefer_not_to_say','Prefer not to say']] },
          type: { type: 'selection', string: 'User Type', required: true, selection: [['employee','Employee'],['customer','Customer'],['vendor','Vendor'],['partner','Partner'],['admin','Admin'],['system','System']] },
          status: { type: 'selection', string: 'Status', required: true, selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['pending','Pending'],['blocked','Blocked']] },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
          departmentId: { type: 'many2one', string: 'Department', relation: 'departments' },
          branchId: { type: 'many2one', string: 'Branch', relation: 'branches' },
          managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
          employeeCode: { type: 'string', string: 'Employee Code' },
          jobTitle: { type: 'string', string: 'Job Title' },
          employmentType: { type: 'selection', string: 'Employment Type', selection: [['full_time','Full Time'],['part_time','Part Time'],['contract','Contract'],['intern','Intern'],['consultant','Consultant']] },
          hireDate: { type: 'date', string: 'Hire Date' },
          language: { type: 'string', string: 'Language' },
          timezone: { type: 'string', string: 'Timezone' },
          currency: { type: 'string', string: 'Currency' },
          twoFactorEnabled: { type: 'boolean', string: 'Two-Factor Authentication' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['username', 'email', 'password', 'type', 'status'] }
          ],
          tabs: [
            { name: 'Personal', groups: [
              { string: 'Name', columns: 2, fields: ['firstName', 'lastName', 'middleName', 'displayName'] },
              { string: 'Contact', columns: 2, fields: ['phone', 'alternatePhone'] },
              { string: 'Details', columns: 2, fields: ['dateOfBirth', 'gender'] },
            ]},
            { name: 'Organization', groups: [
              { string: 'Assignment', columns: 2, fields: ['companyId', 'departmentId', 'branchId', 'managerId'] },
              { string: 'Employment', columns: 2, fields: ['employeeCode', 'jobTitle', 'employmentType', 'hireDate'] },
            ]},
            { name: 'Preferences', groups: [
              { columns: 2, fields: ['language', 'timezone', 'currency'] },
            ]},
            { name: 'Security', groups: [
              { columns: 2, fields: ['twoFactorEnabled'] },
            ]},
          ],
        },
      }
    })

    // ── Department Views ──
    await upsertView({
      id: 'department.list', name: 'Departments', model: 'Department', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'department.list', name: 'Departments', type: 'list', model: 'Department',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
          managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
          headcount: { type: 'integer', string: 'Headcount' },
          budget: { type: 'decimal', string: 'Budget' },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['reorganizing','Reorganizing']] },
        },
        search: true, create: true, edit: true, delete: true, limit: 20,
      }
    })

    await upsertView({
      id: 'department.form', name: 'Department', model: 'Department', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'department.form', name: 'Department', type: 'form', model: 'Department', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          name: { type: 'string', string: 'Name', required: true },
          description: { type: 'text', string: 'Description' },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies', required: true },
          managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive'],['reorganizing','Reorganizing']] },
          headcount: { type: 'integer', string: 'Headcount' },
          budget: { type: 'decimal', string: 'Budget' },
          costCenter: { type: 'string', string: 'Cost Center' },
          profitCenter: { type: 'string', string: 'Profit Center' },
          location: { type: 'string', string: 'Location' },
          email: { type: 'email', string: 'Email' },
          phone: { type: 'phone', string: 'Phone' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'name', 'companyId', 'managerId', 'status'] }
          ],
          tabs: [
            { name: 'Details', groups: [
              { string: 'Info', columns: 2, fields: ['headcount', 'budget', 'costCenter', 'profitCenter'] },
              { string: 'Contact', columns: 2, fields: ['location', 'email', 'phone'] },
            ]},
            { name: 'Description', groups: [
              { columns: 1, fields: ['description'] },
            ]},
          ],
        },
      }
    })

    // ── Branch Views ──
    await upsertView({
      id: 'branch.list', name: 'Branches', model: 'Branch', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'branch.list', name: 'Branches', type: 'list', model: 'Branch',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          type: { type: 'selection', string: 'Type', selection: [['headquarters','Headquarters'],['branch','Branch'],['office','Office'],['warehouse','Warehouse'],['store','Store'],['factory','Factory']] },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
          managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
          employeeCount: { type: 'integer', string: 'Employees' },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['closing','Closing'],['closed','Closed']] },
        },
        search: true, create: true, edit: true, delete: true, limit: 20,
      }
    })

    await upsertView({
      id: 'branch.form', name: 'Branch', model: 'Branch', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'branch.form', name: 'Branch', type: 'form', model: 'Branch', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          name: { type: 'string', string: 'Name', required: true },
          description: { type: 'text', string: 'Description' },
          type: { type: 'selection', string: 'Type', selection: [['headquarters','Headquarters'],['branch','Branch'],['office','Office'],['warehouse','Warehouse'],['store','Store'],['factory','Factory']] },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive'],['closing','Closing'],['closed','Closed']] },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies', required: true },
          managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
          email: { type: 'email', string: 'Email' },
          phone: { type: 'phone', string: 'Phone' },
          fax: { type: 'string', string: 'Fax' },
          timezone: { type: 'string', string: 'Timezone' },
          currency: { type: 'string', string: 'Currency' },
          language: { type: 'string', string: 'Language' },
          employeeCount: { type: 'integer', string: 'Employees' },
          capacity: { type: 'integer', string: 'Capacity' },
          openedAt: { type: 'date', string: 'Opened Date' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'name', 'type', 'status', 'companyId', 'managerId'] }
          ],
          tabs: [
            { name: 'Contact', groups: [
              { columns: 2, fields: ['email', 'phone', 'fax'] },
            ]},
            { name: 'Details', groups: [
              { string: 'Capacity', columns: 2, fields: ['employeeCount', 'capacity', 'openedAt'] },
              { string: 'Locale', columns: 2, fields: ['timezone', 'currency', 'language'] },
            ]},
            { name: 'Description', groups: [
              { columns: 1, fields: ['description'] },
            ]},
          ],
        },
      }
    })

    // ── Currency Views ──
    await upsertView({
      id: 'currency.list', name: 'Currencies', model: 'Currency', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'currency.list', name: 'Currencies', type: 'list', model: 'Currency',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          symbol: { type: 'string', string: 'Symbol' },
          decimals: { type: 'integer', string: 'Decimals' },
          exchangeRate: { type: 'float', string: 'Exchange Rate' },
          isDefault: { type: 'boolean', string: 'Default' },
          isCrypto: { type: 'boolean', string: 'Crypto' },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
        },
        search: true, create: true, edit: true, limit: 50,
        filters: [
          { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
          { id: 'all', name: 'All', domain: [] },
        ],
      }
    })

    await upsertView({
      id: 'currency.form', name: 'Currency', model: 'Currency', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'currency.form', name: 'Currency', type: 'form', model: 'Currency', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          number: { type: 'string', string: 'ISO Number' },
          name: { type: 'string', string: 'Name', required: true },
          symbol: { type: 'string', string: 'Symbol', required: true },
          nativeSymbol: { type: 'string', string: 'Native Symbol' },
          decimals: { type: 'integer', string: 'Decimals' },
          decimalSeparator: { type: 'string', string: 'Decimal Separator' },
          thousandsSeparator: { type: 'string', string: 'Thousands Separator' },
          symbolPosition: { type: 'selection', string: 'Symbol Position', selection: [['before','Before'],['after','After']] },
          negativeFormat: { type: 'string', string: 'Negative Format' },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
          isDefault: { type: 'boolean', string: 'Default Currency' },
          isCrypto: { type: 'boolean', string: 'Cryptocurrency' },
          exchangeRate: { type: 'decimal', string: 'Exchange Rate' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'name', 'symbol', 'status'] }
          ],
          tabs: [
            { name: 'Details', groups: [
              { string: 'Display', columns: 2, fields: ['nativeSymbol', 'symbolPosition', 'negativeFormat'] },
              { string: 'Number Format', columns: 2, fields: ['decimals', 'decimalSeparator', 'thousandsSeparator'] },
            ]},
            { name: 'Exchange', groups: [
              { columns: 2, fields: ['number', 'exchangeRate', 'isDefault', 'isCrypto'] },
            ]},
          ],
        },
      }
    })

    // ── Language Views ──
    await upsertView({
      id: 'language.list', name: 'Languages', model: 'Language', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'language.list', name: 'Languages', type: 'list', model: 'Language',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          nativeName: { type: 'string', string: 'Native Name' },
          direction: { type: 'selection', string: 'Direction', selection: [['ltr','LTR'],['rtl','RTL']] },
          isDefault: { type: 'boolean', string: 'Default' },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
        },
        search: true, create: true, edit: true, limit: 50,
      }
    })

    await upsertView({
      id: 'language.form', name: 'Language', model: 'Language', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'language.form', name: 'Language', type: 'form', model: 'Language', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          isoCode: { type: 'string', string: 'ISO Code', required: true },
          name: { type: 'string', string: 'Name', required: true },
          nativeName: { type: 'string', string: 'Native Name', required: true },
          direction: { type: 'selection', string: 'Direction', required: true, selection: [['ltr','LTR'],['rtl','RTL']] },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
          isDefault: { type: 'boolean', string: 'Default Language' },
          countryCode: { type: 'string', string: 'Country Code' },
          region: { type: 'string', string: 'Region' },
          dateFormat: { type: 'string', string: 'Date Format' },
          timeFormat: { type: 'string', string: 'Time Format' },
          numberFormat: { type: 'string', string: 'Number Format' },
          decimalSeparator: { type: 'string', string: 'Decimal Separator' },
          thousandsSeparator: { type: 'string', string: 'Thousands Separator' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'isoCode', 'name', 'nativeName', 'direction', 'status'] }
          ],
          tabs: [
            { name: 'Regional', groups: [
              { columns: 2, fields: ['countryCode', 'region', 'isDefault'] },
            ]},
            { name: 'Formats', groups: [
              { string: 'Date & Time', columns: 2, fields: ['dateFormat', 'timeFormat'] },
              { string: 'Numbers', columns: 2, fields: ['numberFormat', 'decimalSeparator', 'thousandsSeparator'] },
            ]},
          ],
        },
      }
    })

    // ── Country Views ──
    await upsertView({
      id: 'country.list', name: 'Countries', model: 'Country', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'country.list', name: 'Countries', type: 'list', model: 'Country',
        fields: {
          code: { type: 'string', string: 'Code' },
          code3: { type: 'string', string: 'Code3' },
          name: { type: 'string', string: 'Name' },
          capital: { type: 'string', string: 'Capital' },
          region: { type: 'string', string: 'Region' },
          phoneCode: { type: 'string', string: 'Phone Code' },
          continent: { type: 'selection', string: 'Continent', selection: [['africa','Africa'],['antarctica','Antarctica'],['asia','Asia'],['europe','Europe'],['north_america','North America'],['oceania','Oceania'],['south_america','South America']] },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
        },
        search: true, create: true, edit: true, limit: 100,
        filters: [
          { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
          { id: 'eu', name: 'EU', domain: [['isEU','=',true]] },
          { id: 'all', name: 'All', domain: [] },
        ],
      }
    })

    await upsertView({
      id: 'country.form', name: 'Country', model: 'Country', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'country.form', name: 'Country', type: 'form', model: 'Country', edit: true,
        fields: {
          code: { type: 'string', string: 'Code (2)', required: true },
          code3: { type: 'string', string: 'Code (3)', required: true },
          numericCode: { type: 'string', string: 'Numeric Code' },
          name: { type: 'string', string: 'Name', required: true },
          officialName: { type: 'string', string: 'Official Name' },
          nativeName: { type: 'string', string: 'Native Name' },
          capital: { type: 'string', string: 'Capital' },
          continent: { type: 'selection', string: 'Continent', selection: [['africa','Africa'],['antarctica','Antarctica'],['asia','Asia'],['europe','Europe'],['north_america','North America'],['oceania','Oceania'],['south_america','South America']] },
          region: { type: 'string', string: 'Region' },
          subregion: { type: 'string', string: 'Sub-Region' },
          phoneCode: { type: 'string', string: 'Phone Code' },
          postalCodeFormat: { type: 'string', string: 'Postal Code Format' },
          population: { type: 'integer', string: 'Population' },
          area: { type: 'float', string: 'Area (km²)' },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
          isEU: { type: 'boolean', string: 'EU Member' },
          isUN: { type: 'boolean', string: 'UN Member' },
          flagEmoji: { type: 'string', string: 'Flag' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'code3', 'name', 'officialName', 'status'] }
          ],
          tabs: [
            { name: 'General', groups: [
              { string: 'Names', columns: 2, fields: ['nativeName', 'flagEmoji'] },
              { string: 'Geography', columns: 2, fields: ['capital', 'continent', 'region', 'subregion'] },
              { string: 'Stats', columns: 2, fields: ['population', 'area'] },
            ]},
            { name: 'Details', groups: [
              { string: 'Codes', columns: 2, fields: ['numericCode', 'phoneCode', 'postalCodeFormat'] },
              { string: 'Membership', columns: 2, fields: ['isEU', 'isUN'] },
            ]},
          ],
        },
      }
    })

    // ── State Views ──
    await upsertView({
      id: 'state.list', name: 'States', model: 'State', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'state.list', name: 'States / Provinces', type: 'list', model: 'State',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          countryCode: { type: 'string', string: 'Country' },
          type: { type: 'string', string: 'Type' },
          capital: { type: 'string', string: 'Capital' },
          population: { type: 'integer', string: 'Population' },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
        },
        search: true, create: true, edit: true, limit: 50,
      }
    })

    await upsertView({
      id: 'state.form', name: 'State', model: 'State', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'state.form', name: 'State', type: 'form', model: 'State', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          name: { type: 'string', string: 'Name', required: true },
          countryCode: { type: 'string', string: 'Country Code', required: true },
          type: { type: 'string', string: 'Type' },
          capital: { type: 'string', string: 'Capital' },
          largestCity: { type: 'string', string: 'Largest City' },
          population: { type: 'integer', string: 'Population' },
          area: { type: 'float', string: 'Area (km²)' },
          timezone: { type: 'string', string: 'Timezone' },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'name', 'countryCode', 'type', 'status'] }
          ],
          tabs: [
            { name: 'Details', groups: [
              { columns: 2, fields: ['capital', 'largestCity', 'timezone'] },
              { string: 'Stats', columns: 2, fields: ['population', 'area'] },
            ]},
          ],
        },
      }
    })

    // ── City Views ──
    await upsertView({
      id: 'city.list', name: 'Cities', model: 'City', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'city.list', name: 'Cities', type: 'list', model: 'City',
        fields: {
          name: { type: 'string', string: 'Name' },
          countryCode: { type: 'string', string: 'Country' },
          stateCode: { type: 'string', string: 'State' },
          population: { type: 'integer', string: 'Population' },
          isCapital: { type: 'boolean', string: 'Capital' },
          timezone: { type: 'string', string: 'Timezone' },
          status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
        },
        search: true, create: true, edit: true, limit: 50,
      }
    })

    await upsertView({
      id: 'city.form', name: 'City', model: 'City', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'city.form', name: 'City', type: 'form', model: 'City', edit: true,
        fields: {
          name: { type: 'string', string: 'Name', required: true },
          localName: { type: 'string', string: 'Local Name' },
          countryCode: { type: 'string', string: 'Country Code', required: true },
          stateCode: { type: 'string', string: 'State Code' },
          population: { type: 'integer', string: 'Population' },
          elevation: { type: 'float', string: 'Elevation (m)' },
          timezone: { type: 'string', string: 'Timezone' },
          isCapital: { type: 'boolean', string: 'National Capital' },
          isStateCapital: { type: 'boolean', string: 'State Capital' },
          status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
        },
        layout: {
          header: [
            { columns: 2, fields: ['name', 'localName', 'countryCode', 'stateCode', 'status'] }
          ],
          tabs: [
            { name: 'Details', groups: [
              { columns: 2, fields: ['population', 'elevation', 'timezone'] },
              { string: 'Flags', columns: 2, fields: ['isCapital', 'isStateCapital'] },
            ]},
          ],
        },
      }
    })

    // ── Sequence Views ──
    await upsertView({
      id: 'sequence.list', name: 'Sequences', model: 'Sequence', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'sequence.list', name: 'Sequences', type: 'list', model: 'Sequence',
        fields: {
          code: { type: 'string', string: 'Code' },
          name: { type: 'string', string: 'Name' },
          prefix: { type: 'string', string: 'Prefix' },
          currentValue: { type: 'integer', string: 'Current Value' },
          paddingLength: { type: 'integer', string: 'Padding' },
          resetPeriod: { type: 'selection', string: 'Reset', selection: [['never','Never'],['daily','Daily'],['monthly','Monthly'],['yearly','Yearly']] },
          isActive: { type: 'boolean', string: 'Active' },
        },
        search: true, create: true, edit: true, delete: true, limit: 50,
      }
    })

    await upsertView({
      id: 'sequence.form', name: 'Sequence', model: 'Sequence', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'sequence.form', name: 'Sequence', type: 'form', model: 'Sequence', edit: true,
        fields: {
          code: { type: 'string', string: 'Code', required: true },
          name: { type: 'string', string: 'Name', required: true },
          description: { type: 'text', string: 'Description' },
          prefix: { type: 'string', string: 'Prefix' },
          suffix: { type: 'string', string: 'Suffix' },
          separator: { type: 'string', string: 'Separator' },
          currentValue: { type: 'integer', string: 'Current Value' },
          minValue: { type: 'integer', string: 'Min Value' },
          maxValue: { type: 'integer', string: 'Max Value' },
          increment: { type: 'integer', string: 'Increment' },
          paddingLength: { type: 'integer', string: 'Padding Length' },
          paddingChar: { type: 'string', string: 'Padding Char' },
          resetPeriod: { type: 'selection', string: 'Reset Period', selection: [['never','Never'],['daily','Daily'],['monthly','Monthly'],['yearly','Yearly']] },
          format: { type: 'string', string: 'Format Pattern' },
          isActive: { type: 'boolean', string: 'Active' },
          isLocked: { type: 'boolean', string: 'Locked' },
          companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
          branchId: { type: 'many2one', string: 'Branch', relation: 'branches' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['code', 'name', 'isActive', 'isLocked'] }
          ],
          tabs: [
            { name: 'Numbering', groups: [
              { string: 'Format', columns: 2, fields: ['prefix', 'suffix', 'separator', 'format'] },
              { string: 'Counter', columns: 2, fields: ['currentValue', 'minValue', 'maxValue', 'increment'] },
              { string: 'Padding', columns: 2, fields: ['paddingLength', 'paddingChar'] },
            ]},
            { name: 'Reset', groups: [
              { columns: 2, fields: ['resetPeriod'] },
            ]},
            { name: 'Scope', groups: [
              { columns: 2, fields: ['companyId', 'branchId'] },
              { columns: 1, fields: ['description'] },
            ]},
          ],
        },
      }
    })

    // ── Session Views ──
    await upsertView({
      id: 'session.list', name: 'Sessions', model: 'Session', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'session.list', name: 'Sessions', type: 'list', model: 'Session',
        fields: {
          userId: { type: 'many2one', string: 'User', relation: 'users' },
          device: { type: 'string', string: 'Device' },
          browser: { type: 'string', string: 'Browser' },
          ipAddress: { type: 'string', string: 'IP Address' },
          isActive: { type: 'boolean', string: 'Active' },
          lastActivityAt: { type: 'datetime', string: 'Last Activity' },
          expiresAt: { type: 'datetime', string: 'Expires' },
          createdAt: { type: 'datetime', string: 'Created' },
        },
        search: true, create: false, edit: false, delete: true,
        filters: [
          { id: 'active', name: 'Active', domain: [['isActive','=',true]], default: true },
          { id: 'expired', name: 'Expired', domain: [['isActive','=',false]] },
          { id: 'all', name: 'All', domain: [] },
        ],
        orderBy: ['-lastActivityAt'], limit: 50,
      }
    })

    // ── Activity Views ──
    await upsertView({
      id: 'activity.list', name: 'Activities', model: 'Activity', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'activity.list', name: 'Activities', type: 'list', model: 'Activity',
        fields: {
          type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['login','Login'],['logout','Logout'],['create','Create'],['read','Read'],['update','Update'],['delete','Delete'],['export','Export'],['import','Import'],['api_call','API Call'],['other','Other']] },
          userId: { type: 'many2one', string: 'User', relation: 'users' },
          resource: { type: 'string', string: 'Resource' },
          action: { type: 'string', string: 'Action' },
          method: { type: 'string', string: 'Method' },
          statusCode: { type: 'integer', string: 'Status' },
          ipAddress: { type: 'string', string: 'IP Address' },
          duration: { type: 'integer', string: 'Duration (ms)' },
          createdAt: { type: 'datetime', string: 'Date' },
        },
        search: true, create: false, edit: false, delete: false,
        filters: [
          { id: 'logins', name: 'Logins', domain: [['type','=','login']] },
          { id: 'writes', name: 'Writes', domain: [['type','in',['create','update','delete']]] },
          { id: 'errors', name: 'Errors', domain: [['statusCode','>=',400]] },
          { id: 'all', name: 'All', domain: [], default: true },
        ],
        orderBy: ['-createdAt'], limit: 50,
      }
    })

    // ── Action Views ──
    await upsertView({
      id: 'action.list', name: 'Actions', model: 'Action', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'action.list', name: 'Actions', type: 'list', model: 'Action',
        fields: {
          name: { type: 'string', string: 'Name' },
          code: { type: 'string', string: 'Code' },
          type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['window','Window'],['url','URL'],['server','Server'],['client','Client'],['report','Report'],['wizard','Wizard']] },
          model: { type: 'string', string: 'Model' },
          target: { type: 'selection', string: 'Target', selection: [['current','Current'],['new','New'],['modal','Modal'],['fullscreen','Fullscreen']] },
          isActive: { type: 'boolean', string: 'Active' },
          sequence: { type: 'integer', string: 'Sequence' },
        },
        search: true, create: true, edit: true, delete: true, limit: 50,
      }
    })

    await upsertView({
      id: 'action.form', name: 'Action', model: 'Action', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'action.form', name: 'Action', type: 'form', model: 'Action', edit: true,
        fields: {
          name: { type: 'string', string: 'Name', required: true },
          code: { type: 'string', string: 'Code' },
          description: { type: 'text', string: 'Description' },
          type: { type: 'selection', string: 'Type', required: true, selection: [['window','Window'],['url','URL'],['server','Server'],['client','Client'],['report','Report'],['wizard','Wizard']] },
          model: { type: 'string', string: 'Model' },
          viewId: { type: 'string', string: 'View ID' },
          viewMode: { type: 'string', string: 'View Mode' },
          target: { type: 'selection', string: 'Target', selection: [['current','Current'],['new','New'],['modal','Modal'],['fullscreen','Fullscreen']] },
          url: { type: 'url', string: 'URL' },
          method: { type: 'string', string: 'Method' },
          icon: { type: 'string', string: 'Icon' },
          isActive: { type: 'boolean', string: 'Active' },
          sequence: { type: 'integer', string: 'Sequence' },
          binding: { type: 'selection', string: 'Binding', selection: [['action','Action'],['action_multi','Multi Action'],['report','Report'],['none','None']] },
          bindingModel: { type: 'string', string: 'Binding Model' },
          context: { type: 'json', string: 'Context' },
          domain: { type: 'json', string: 'Domain' },
          params: { type: 'json', string: 'Parameters' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['name', 'code', 'type', 'target', 'isActive', 'sequence'] }
          ],
          tabs: [
            { name: 'Action', groups: [
              { string: 'View', columns: 2, fields: ['model', 'viewId', 'viewMode'] },
              { string: 'URL / Server', columns: 2, fields: ['url', 'method', 'icon'] },
            ]},
            { name: 'Binding', groups: [
              { columns: 2, fields: ['binding', 'bindingModel'] },
            ]},
            { name: 'Advanced', groups: [
              { columns: 1, fields: ['context', 'domain', 'params', 'description'] },
            ]},
          ],
        },
      }
    })

    // ── Settings Views ──
    await upsertView({
      id: 'settings.list', name: 'Settings', model: 'Setting', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'settings.list', name: 'Settings', type: 'list', model: 'Setting',
        fields: {
          scope: { type: 'selection', string: 'Scope', widget: 'badge', selection: [['system','System'],['company','Company'],['branch','Branch'],['department','Department'],['user','User']] },
          module: { type: 'string', string: 'Module' },
          category: { type: 'string', string: 'Category' },
          key: { type: 'string', string: 'Key' },
          label: { type: 'string', string: 'Label' },
          type: { type: 'selection', string: 'Type', selection: [['string','String'],['number','Number'],['boolean','Boolean'],['date','Date'],['json','JSON'],['array','Array']] },
          isPublic: { type: 'boolean', string: 'Public' },
          isReadOnly: { type: 'boolean', string: 'Read-Only' },
        },
        search: true, create: true, edit: true, delete: true,
        filters: [
          { id: 'system', name: 'System', domain: [['scope','=','system']], default: true },
          { id: 'company', name: 'Company', domain: [['scope','=','company']] },
          { id: 'user', name: 'User', domain: [['scope','=','user']] },
          { id: 'all', name: 'All', domain: [] },
        ],
        orderBy: ['module', 'category', 'key'], limit: 50,
      }
    })

    await upsertView({
      id: 'settings.form', name: 'Setting', model: 'Setting', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'settings.form', name: 'Setting', type: 'form', model: 'Setting', edit: true,
        fields: {
          scope: { type: 'selection', string: 'Scope', required: true, selection: [['system','System'],['company','Company'],['branch','Branch'],['department','Department'],['user','User']] },
          scopeId: { type: 'string', string: 'Scope ID' },
          module: { type: 'string', string: 'Module', required: true },
          category: { type: 'string', string: 'Category', required: true },
          key: { type: 'string', string: 'Key', required: true },
          label: { type: 'string', string: 'Label' },
          description: { type: 'text', string: 'Description' },
          help: { type: 'text', string: 'Help Text' },
          type: { type: 'selection', string: 'Value Type', required: true, selection: [['string','String'],['number','Number'],['boolean','Boolean'],['date','Date'],['json','JSON'],['array','Array']] },
          value: { type: 'json', string: 'Value', required: true },
          defaultValue: { type: 'json', string: 'Default Value' },
          validation: { type: 'json', string: 'Validation Rules' },
          options: { type: 'json', string: 'Options' },
          isPublic: { type: 'boolean', string: 'Public' },
          isReadOnly: { type: 'boolean', string: 'Read-Only' },
          isRequired: { type: 'boolean', string: 'Required' },
          isEncrypted: { type: 'boolean', string: 'Encrypted' },
          sortOrder: { type: 'integer', string: 'Sort Order' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['scope', 'scopeId', 'module', 'category', 'key', 'label'] }
          ],
          tabs: [
            { name: 'Value', groups: [
              { columns: 2, fields: ['type', 'sortOrder'] },
              { columns: 1, fields: ['value', 'defaultValue'] },
            ]},
            { name: 'Validation', groups: [
              { columns: 1, fields: ['validation', 'options'] },
            ]},
            { name: 'Options', groups: [
              { string: 'Flags', columns: 2, fields: ['isPublic', 'isReadOnly', 'isRequired', 'isEncrypted'] },
              { columns: 1, fields: ['description', 'help'] },
            ]},
          ],
        },
      }
    })

    // ── Config Views ──
    await upsertView({
      id: 'config.list', name: 'Configuration', model: 'Config', type: 'list', module: 'base', is_default: true,
      definition: {
        id: 'config.list', name: 'Configuration', type: 'list', model: 'Config',
        fields: {
          key: { type: 'string', string: 'Key' },
          label: { type: 'string', string: 'Label' },
          module: { type: 'string', string: 'Module' },
          category: { type: 'string', string: 'Category' },
          valueType: { type: 'selection', string: 'Type', selection: [['string','String'],['number','Number'],['boolean','Boolean'],['json','JSON'],['text','Text'],['url','URL'],['email','Email'],['color','Color'],['selection','Selection']] },
          isSystem: { type: 'boolean', string: 'System' },
          isReadOnly: { type: 'boolean', string: 'Read-Only' },
          sequence: { type: 'integer', string: 'Seq' },
        },
        search: true, create: true, edit: true, delete: true,
        filters: [
          { id: 'general', name: 'General', domain: [['category','=','general']], default: true },
          { id: 'email', name: 'Email', domain: [['category','=','email']] },
          { id: 'security', name: 'Security', domain: [['category','=','security']] },
          { id: 'appearance', name: 'Appearance', domain: [['category','=','appearance']] },
          { id: 'all', name: 'All', domain: [] },
        ],
        orderBy: ['module', 'category', 'sequence'], limit: 50,
      }
    })

    await upsertView({
      id: 'config.form', name: 'Config', model: 'Config', type: 'form', module: 'base', is_default: true,
      definition: {
        id: 'config.form', name: 'Configuration', type: 'form', model: 'Config', edit: true,
        fields: {
          key: { type: 'string', string: 'Key', required: true },
          label: { type: 'string', string: 'Label', required: true },
          description: { type: 'text', string: 'Description' },
          module: { type: 'string', string: 'Module', required: true },
          category: { type: 'string', string: 'Category', required: true },
          subcategory: { type: 'string', string: 'Subcategory' },
          valueType: { type: 'selection', string: 'Value Type', required: true, selection: [['string','String'],['number','Number'],['boolean','Boolean'],['json','JSON'],['text','Text'],['url','URL'],['email','Email'],['color','Color'],['selection','Selection']] },
          value: { type: 'json', string: 'Value', required: true },
          defaultValue: { type: 'json', string: 'Default Value' },
          options: { type: 'json', string: 'Options (for selection type)' },
          validation: { type: 'json', string: 'Validation Rules' },
          icon: { type: 'string', string: 'Icon' },
          help: { type: 'text', string: 'Help Text' },
          placeholder: { type: 'string', string: 'Placeholder' },
          isSystem: { type: 'boolean', string: 'System Config' },
          isReadOnly: { type: 'boolean', string: 'Read-Only' },
          isRequired: { type: 'boolean', string: 'Required' },
          isVisible: { type: 'boolean', string: 'Visible' },
          sequence: { type: 'integer', string: 'Sequence' },
        },
        layout: {
          header: [
            { columns: 2, fields: ['key', 'label', 'module', 'category', 'valueType', 'sequence'] }
          ],
          tabs: [
            { name: 'Value', groups: [
              { columns: 1, fields: ['value', 'defaultValue'] },
              { columns: 1, fields: ['options'] },
            ]},
            { name: 'Display', groups: [
              { columns: 2, fields: ['subcategory', 'icon', 'placeholder'] },
              { columns: 1, fields: ['description', 'help'] },
            ]},
            { name: 'Flags', groups: [
              { columns: 2, fields: ['isSystem', 'isReadOnly', 'isRequired', 'isVisible'] },
              { columns: 1, fields: ['validation'] },
            ]},
          ],
        },
      }
    })

    // ── Dashboard View ──
    await upsertView({
      id: 'dashboard.dashboard', name: 'Dashboard', model: 'Dashboard', type: 'dashboard', module: 'base', is_default: true,
      definition: {
        id: 'dashboard.dashboard', name: 'Dashboard', type: 'dashboard', model: 'Dashboard',
        fields: {},
      }
    })
  }
}

// Auto-initialize on import
BaseModule.initialize().catch(console.error)