// ───────────────────────────────────────────────────────────────────
// Onboarding views — list + form for each model.
// Definitions are kept terse on purpose; the chat surface is the main
// UI and these list views are operator-facing (audit, debug, edit).
// ───────────────────────────────────────────────────────────────────

const tinyList = (id: string, model: string, name: string, fields: Record<string, any>, extras: Record<string, any> = {}) => ({
  id, name, model, type: 'list', module: 'onboarding', is_default: true,
  definition: {
    id, name, type: 'list', model,
    search: true, create: extras.create !== false, edit: true, delete: true,
    fields,
    actions: extras.actions || [],
    orderBy: extras.orderBy || ['-created_at'],
    limit: 50,
  },
})

const tinyForm = (id: string, model: string, name: string, fields: Record<string, any>, actions: string[] = []) => ({
  id, name, model, type: 'form', module: 'onboarding', is_default: true,
  definition: { id, name, type: 'form', model, edit: true, fields, actions },
})

export const allViews = [
  // Business profile
  tinyList('business_profile.list', 'BusinessProfile', 'Business profiles', {
    name: { type: 'string', string: 'Name' },
    industry: { type: 'string', string: 'Industry' },
    niche: { type: 'string', string: 'Niche' },
    countryCode: { type: 'string', string: 'Country' },
    sizeBand: { type: 'string', string: 'Size' },
    status: { type: 'string', string: 'Status' },
    completeness: { type: 'integer', string: 'Completeness %' },
    lastConsultedAt: { type: 'datetime', string: 'Last consulted' },
  }),
  tinyForm('business_profile.form', 'BusinessProfile', 'Business profile', {
    name: { type: 'string', string: 'Name', required: true },
    industry: { type: 'string', string: 'Industry' },
    niche: { type: 'string', string: 'Niche' },
    subSegment: { type: 'string', string: 'Sub-segment' },
    countryCode: { type: 'string', string: 'Country' },
    locale: { type: 'string', string: 'Locale' },
    currency: { type: 'string', string: 'Currency' },
    calendar: { type: 'string', string: 'Calendar' },
    textDirection: { type: 'string', string: 'Direction' },
    vatRate: { type: 'decimal', string: 'VAT rate' },
    einvoicingScheme: { type: 'string', string: 'E-invoicing' },
    sizeBand: { type: 'string', string: 'Size band' },
    employeeCount: { type: 'integer', string: 'Employees' },
    primaryGoals: { type: 'json', string: 'Goals' },
    painPoints: { type: 'json', string: 'Pain points' },
    productCategories: { type: 'json', string: 'Product categories' },
    brandsCarried: { type: 'json', string: 'Brands carried' },
    knowledge: { type: 'json', string: 'Knowledge log', readonly: true },
    status: { type: 'string', string: 'Status' },
    completeness: { type: 'integer', string: 'Completeness %', readonly: true },
  }),

  // Recipes
  tinyList('business_recipe.list', 'BusinessRecipe', 'Business recipes', {
    name: { type: 'string', string: 'Name' },
    code: { type: 'string', string: 'Code' },
    industry: { type: 'string', string: 'Industry' },
    niche: { type: 'string', string: 'Niche' },
    countryCodes: { type: 'json', string: 'Countries' },
    matchScore: { type: 'integer', string: 'Base score' },
    installCount: { type: 'integer', string: 'Installs' },
  }, { orderBy: ['industry', '-matchScore'] }),
  tinyForm('business_recipe.form', 'BusinessRecipe', 'Business recipe', {
    name: { type: 'string', string: 'Name', required: true },
    code: { type: 'string', string: 'Code', required: true },
    description: { type: 'text', string: 'Description' },
    industry: { type: 'string', string: 'Industry', required: true },
    niche: { type: 'string', string: 'Niche' },
    nicheKeywords: { type: 'json', string: 'Keywords' },
    countryCodes: { type: 'json', string: 'Country codes' },
    sizeBands: { type: 'json', string: 'Size bands' },
    matchScore: { type: 'integer', string: 'Base match score' },
    modules: { type: 'json', string: 'Modules' },
    workflowTemplates: { type: 'json', string: 'Workflow templates' },
    surfacedModels: { type: 'json', string: 'Surfaced models' },
    localizationOverrides: { type: 'json', string: 'Localization' },
    pinnedReports: { type: 'json', string: 'Pinned reports' },
    sampleData: { type: 'json', string: 'Sample data' },
    tourCodes: { type: 'json', string: 'Tours' },
    growthPath: { type: 'json', string: 'Growth path' },
  }),

  // Plans
  tinyList('configuration_plan.list', 'ConfigurationPlan', 'Configuration plans', {
    summary: { type: 'string', string: 'Summary' },
    status: { type: 'string', string: 'Status' },
    stepsTotal: { type: 'integer', string: 'Steps' },
    stepsCompleted: { type: 'integer', string: 'Done' },
    stepsFailed: { type: 'integer', string: 'Failed' },
    appliedAt: { type: 'datetime', string: 'Applied' },
  }, { actions: ['approve', 'cancel', 'replan'], create: false }),
  tinyForm('configuration_plan.form', 'ConfigurationPlan', 'Configuration plan', {
    summary: { type: 'string', string: 'Summary', readonly: true },
    status: { type: 'string', string: 'Status', readonly: true },
    steps: { type: 'json', string: 'Steps', readonly: true },
    profileSnapshot: { type: 'json', string: 'Profile snapshot', readonly: true },
    stepsTotal: { type: 'integer', string: 'Steps', readonly: true },
    stepsCompleted: { type: 'integer', string: 'Completed', readonly: true },
    stepsFailed: { type: 'integer', string: 'Failed', readonly: true },
    appliedAt: { type: 'datetime', string: 'Applied at', readonly: true },
    lastError: { type: 'text', string: 'Last error', readonly: true },
  }, ['approve', 'cancel', 'replan']),

  // Sessions + messages
  tinyList('onboarding_session.list', 'OnboardingSession', 'Onboarding sessions', {
    phase: { type: 'string', string: 'Phase' },
    messageCount: { type: 'integer', string: 'Turns' },
    activeTourCode: { type: 'string', string: 'Active tour' },
    startedAt: { type: 'datetime', string: 'Started' },
    completedAt: { type: 'datetime', string: 'Completed' },
  }, { create: false }),

  tinyList('onboarding_message.list', 'OnboardingMessage', 'Onboarding messages', {
    role: { type: 'string', string: 'Role' },
    content: { type: 'string', string: 'Content' },
    promptTokens: { type: 'integer', string: 'Prompt tokens' },
    completionTokens: { type: 'integer', string: 'Completion tokens' },
    created_at: { type: 'datetime', string: 'When' },
  }, { create: false, orderBy: ['created_at'] }),

  // Tours
  tinyList('ui_tour.list', 'UiTour', 'UI tours', {
    name: { type: 'string', string: 'Name' },
    code: { type: 'string', string: 'Code' },
    landingModule: { type: 'string', string: 'Module' },
    timesStarted: { type: 'integer', string: 'Starts' },
    timesCompleted: { type: 'integer', string: 'Completes' },
  }),
  tinyForm('ui_tour.form', 'UiTour', 'UI tour', {
    name: { type: 'string', string: 'Name', required: true },
    code: { type: 'string', string: 'Code', required: true },
    description: { type: 'text', string: 'Description' },
    landingUrl: { type: 'string', string: 'Landing URL' },
    landingModule: { type: 'string', string: 'Module' },
    industries: { type: 'json', string: 'Industries' },
    niches: { type: 'json', string: 'Niches' },
    triggerKeywords: { type: 'json', string: 'Trigger keywords' },
    requiresModules: { type: 'json', string: 'Required modules' },
    steps: { type: 'json', string: 'Steps' },
  }),
]
