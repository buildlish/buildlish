/**
 * Business recipes — curated configuration bundles per niche × country.
 * Each record becomes a `business_recipes` row. The consultant agent
 * picks the highest-scoring recipe(s) for a given profile.
 *
 * Adding a new niche = adding a record here. No code changes needed.
 */
export default {
  model: 'business_recipes',
  noupdate: true,
  records: [

    // ─────────────────────────────────────────────────────────────────
    //  KSA — New cars dealer (multi-brand). The walked-through example.
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'recipe_ksa_new_car_dealer_multi',
      code: 'ksa.new_car_dealer.multi_brand',
      name: 'KSA — New car dealer (multi-brand)',
      description: 'Saudi Arabia multi-brand new-vehicle dealership. Starts focused: CRM for leads, sales orders for quotations, inventory for stock visibility. Localization: Arabic UI, SAR, Hijri calendar, ZATCA e-invoicing, 15% VAT. Growth path adds accounting and after-sales.',
      version: '1.0.0',
      industry: 'automotive',
      niche: 'new car dealer',
      nicheKeywords: ['car', 'cars', 'dealer', 'dealership', 'automotive', 'vehicle', 'sale', 'سيارات', 'وكالة', 'معرض'],
      countryCodes: ['SA'],
      sizeBands: ['micro', 'small', 'medium'],
      matchScore: 95,
      icon: 'car',
      author: 'Buildlish',
      source: 'system',
      tags: ['ksa', 'automotive', 'new-cars', 'multi-brand', 'zatca'],
      documentation: 'Designed for a multi-brand new car dealership in Saudi Arabia operating one or more showrooms. Starts with the 4 essential modules; growthPath suggests accounting + after-sales once monthly revenue passes the configured band.',
      modules: [
        { code: 'crm', required: true, reason: 'Capture and qualify walk-ins, web leads, and fleet enquiries' },
        { code: 'products', required: true, reason: 'Vehicle catalogue with brand, model, year, trim' },
        { code: 'operations', required: true, reason: 'Sales orders and reservations' },
        { code: 'workflow', required: true, reason: 'Approvals for high-value sales and discounts' },
        { code: 'notification', required: false, reason: 'WhatsApp / SMS lead notifications' },
      ],
      workflowTemplates: [
        {
          templateCode: 'automotive.purchase_approval',
          workflowCode: 'ksa_dealer_vehicle_purchase',
          workflowName: 'Vehicle purchase approval',
          parameters: {
            serviceManagerLimit: 50000,    // SAR
            gmLimit: 500000,
            regionalLimit: 2000000,
            currency: 'SAR',
            dueAfterHours: 24,
          },
          autoActivate: true,
        },
      ],
      surfacedModels: [
        { model: 'CrmLead', view: 'crmlead.kanban', menuLabel: 'Leads', menuParent: 'crm' },
        { model: 'Product', view: 'product.list', menuLabel: 'Vehicles', menuParent: 'inventory' },
        { model: 'SalesOrder', view: 'salesorder.list', menuLabel: 'Sales orders', menuParent: 'sales' },
      ],
      localizationOverrides: {
        currency: 'SAR',
        vatRate: 0.15,
        calendar: 'hijri',
        einvoicingScheme: 'zatca',
        textDirection: 'rtl',
        locale: 'ar_SA',
      },
      pinnedReports: [
        { code: 'leads_this_month', name: 'Leads this month' },
        { code: 'pipeline_by_stage', name: 'Pipeline by stage' },
      ],
      tourCodes: ['create_first_lead', 'first_sales_order', 'run_first_approval'],
      growthPath: [
        { trigger: { sizeBand: 'small', monthlyRevenueBand: '>500k_sar' }, suggestRecipe: 'ksa.dealer_with_accounting' },
        { trigger: { multiBranch: true }, suggestRecipe: 'ksa.dealer_multi_branch' },
      ],
    },

    // ─────────────────────────────────────────────────────────────────
    //  KSA — Used cars dealer
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'recipe_ksa_used_car_dealer',
      code: 'ksa.used_car_dealer',
      name: 'KSA — Used car dealer',
      description: 'Saudi Arabia used-vehicle dealership. Emphasises inspection records and individual vehicle costing over OEM relationships.',
      version: '1.0.0',
      industry: 'automotive',
      niche: 'used car dealer',
      nicheKeywords: ['used', 'second hand', 'used cars', 'مستعمل', 'مستعملة', 'سيارات مستعملة'],
      countryCodes: ['SA'],
      sizeBands: ['micro', 'small'],
      matchScore: 90,
      icon: 'car',
      author: 'Buildlish',
      source: 'system',
      tags: ['ksa', 'automotive', 'used-cars'],
      modules: [
        { code: 'crm', required: true },
        { code: 'products', required: true, reason: 'One product = one VIN' },
        { code: 'operations', required: true },
        { code: 'workflow', required: true },
      ],
      workflowTemplates: [
        {
          templateCode: 'automotive.purchase_approval',
          workflowCode: 'ksa_used_car_purchase',
          workflowName: 'Used vehicle acquisition approval',
          parameters: {
            serviceManagerLimit: 30000,
            gmLimit: 150000,
            regionalLimit: 500000,
            currency: 'SAR',
            dueAfterHours: 12,
          },
        },
      ],
      localizationOverrides: {
        currency: 'SAR', vatRate: 0.15, calendar: 'hijri',
        einvoicingScheme: 'zatca', textDirection: 'rtl', locale: 'ar_SA',
      },
      tourCodes: ['create_first_lead', 'first_sales_order'],
    },

    // ─────────────────────────────────────────────────────────────────
    //  KSA — Consulting firm (services business)
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'recipe_ksa_consulting',
      code: 'ksa.consulting_firm',
      name: 'KSA — Consulting firm',
      description: 'Saudi Arabia professional-services firm. CRM for leads, projects for engagements, timesheets for billing, invoicing with ZATCA.',
      version: '1.0.0',
      industry: 'consulting',
      niche: 'consulting firm',
      nicheKeywords: ['consult', 'consulting', 'advisory', 'services', 'استشارات', 'استشاري'],
      countryCodes: ['SA'],
      sizeBands: ['solo', 'micro', 'small'],
      matchScore: 90,
      icon: 'briefcase',
      author: 'Buildlish',
      source: 'system',
      tags: ['ksa', 'services', 'consulting'],
      modules: [
        { code: 'crm', required: true },
        { code: 'projects', required: true },
        { code: 'timesheets', required: true },
        { code: 'workflow', required: false },
      ],
      workflowTemplates: [
        {
          templateCode: 'generic.expense_approval',
          workflowCode: 'consulting_expense_approval',
          workflowName: 'Expense approval',
          parameters: { financeThreshold: 5000, managerSlaHours: 24, financeSlaHours: 48, financeRole: 'finance_approver' },
        },
      ],
      localizationOverrides: {
        currency: 'SAR', vatRate: 0.15, calendar: 'hijri',
        einvoicingScheme: 'zatca', textDirection: 'rtl', locale: 'ar_SA',
      },
      tourCodes: ['create_first_lead', 'log_first_timesheet'],
    },

    // ─────────────────────────────────────────────────────────────────
    //  KSA — Small e-commerce
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'recipe_ksa_ecommerce',
      code: 'ksa.ecommerce_smb',
      name: 'KSA — E-commerce store (SMB)',
      description: 'Online store in Saudi Arabia. Inventory, sales orders, payments, ZATCA invoicing, marketing.',
      version: '1.0.0',
      industry: 'ecommerce',
      niche: 'e-commerce',
      nicheKeywords: ['ecommerce', 'online store', 'webshop', 'shop', 'متجر إلكتروني', 'متجر'],
      countryCodes: ['SA'],
      sizeBands: ['micro', 'small', 'medium'],
      matchScore: 85,
      icon: 'shopping-bag',
      author: 'Buildlish',
      source: 'system',
      tags: ['ksa', 'retail', 'ecommerce'],
      modules: [
        { code: 'products', required: true },
        { code: 'operations', required: true },
        { code: 'crm', required: true },
        { code: 'marketing', required: false },
        { code: 'workflow', required: true },
      ],
      workflowTemplates: [
        {
          templateCode: 'generic.expense_approval',
          workflowCode: 'ecom_refund_approval',
          workflowName: 'Refund approval',
          parameters: { financeThreshold: 1000, managerSlaHours: 6, financeSlaHours: 24, financeRole: 'finance_approver' },
        },
      ],
      localizationOverrides: {
        currency: 'SAR', vatRate: 0.15, calendar: 'gregorian',
        einvoicingScheme: 'zatca', textDirection: 'rtl', locale: 'ar_SA',
      },
      tourCodes: ['create_first_product', 'first_sales_order'],
    },

    // ─────────────────────────────────────────────────────────────────
    //  Generic — Solo founder / micro SMB
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'recipe_generic_solo',
      code: 'generic.solo_founder',
      name: 'Generic — Solo founder',
      description: 'A single-person business getting off the ground. Minimal: CRM + invoicing. Grow into the rest as needed.',
      version: '1.0.0',
      industry: 'services',
      niche: 'solo',
      nicheKeywords: ['solo', 'freelance', 'consultant', 'one person'],
      countryCodes: [],
      sizeBands: ['solo'],
      matchScore: 60,
      icon: 'user',
      author: 'Buildlish',
      source: 'system',
      tags: ['generic', 'starter', 'solo'],
      modules: [
        { code: 'crm', required: true },
        { code: 'contacts', required: true },
      ],
      workflowTemplates: [],
      tourCodes: ['create_first_lead'],
    },
  ],
}
