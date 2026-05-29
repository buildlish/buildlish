/**
 * Additional BusinessRecipes — verticals not covered by recipes.ts.
 *
 * Same model + upsert semantics as recipes.ts (ModuleLoader processes
 * each data file in manifest order, upserting by `xmlid`). Splitting
 * into a second file keeps the original concise; adding more is just
 * another file in `data/` + adding the path to manifest.json.
 */

export default {
  model: 'business_recipes',
  noupdate: false,
  records: [
    // ── Healthcare clinic (small / mid) ─────────────────────────────
    {
      xmlid: 'onboarding.recipe_healthcare_clinic',
      code: 'healthcare_clinic',
      name: 'Healthcare Clinic',
      description:
        'Outpatient clinic / polyclinic. Patient registry, appointments, encounter notes, invoicing, basic inventory for consumables.',
      industry: 'healthcare',
      niche: 'outpatient_clinic',
      nicheKeywords: ['clinic', 'doctor', 'medical', 'healthcare', 'polyclinic', 'patient', 'عيادة', 'طبيب'],
      countryCodes: [],
      sizeBands: ['small', 'medium'],
      matchScore: 78,
      modules: [
        { code: 'contacts',                 required: true, reason: 'Patient master + responsible adult' },
        { code: 'crm',                      required: false, reason: 'Lead capture from website / referrals' },
        { code: 'finance.invoicing',        required: true,  reason: 'Patient bills + insurance claims' },
        { code: 'hrms.employees',           required: true,  reason: 'Doctors + nurses + admin staff' },
      ],
      workflowTemplates: [
        { templateCode: 'patient_visit_to_invoice', autoActivate: true },
      ],
      surfacedModels: [
        { model: 'Contact', view: 'list', menuLabel: 'Patients' },
        { model: 'Invoice', view: 'list', menuLabel: 'Bills' },
      ],
      tourCodes: ['add_first_patient', 'first_invoice'],
      tags: ['healthcare', 'b2c', 'service'],
      icon: 'stethoscope',
      author: 'Buildlish',
      source: 'system',
      documentation: [
        'Growth path:',
        '  • operations.inventory — pharmacy + consumables',
        '  • hrms.attendance — shift rota for nurses',
        '  • finance.accounting — full GL when revenue justifies it',
        '  • marketing — patient retention campaigns',
      ].join('\n'),
    },

    // ── Restaurant (single location) ────────────────────────────────
    {
      xmlid: 'onboarding.recipe_restaurant_single',
      code: 'restaurant_single_location',
      name: 'Restaurant — Single Location',
      description:
        'Dine-in + takeaway restaurant. Menu items, orders, kitchen workflow, daily cash reconciliation.',
      industry: 'hospitality',
      niche: 'restaurant',
      nicheKeywords: ['restaurant', 'cafe', 'kitchen', 'menu', 'dine-in', 'takeaway', 'مطعم', 'كافيه'],
      countryCodes: [],
      sizeBands: ['micro', 'small'],
      matchScore: 75,
      modules: [
        { code: 'operations.products',  required: true,  reason: 'Menu items with recipes / modifiers' },
        { code: 'operations.sales',     required: true,  reason: 'Order capture + table assignment' },
        { code: 'operations.inventory', required: false, reason: 'Add when ingredient tracking matters' },
        { code: 'finance.accounting',   required: true },
      ],
      workflowTemplates: [
        { templateCode: 'order_to_kitchen_to_settlement', autoActivate: true },
        { templateCode: 'daily_cash_reconciliation',      autoActivate: true },
      ],
      tourCodes: ['build_first_menu', 'take_first_order'],
      tags: ['hospitality', 'food'],
      icon: 'utensils',
      author: 'Buildlish',
      source: 'system',
    },

    // ── School / training centre ────────────────────────────────────
    {
      xmlid: 'onboarding.recipe_school_basic',
      code: 'school_basic',
      name: 'School / Training Centre',
      description:
        'Student registry, course catalog, enrollment + fee collection, attendance, parent communication.',
      industry: 'education',
      niche: 'private_school',
      nicheKeywords: ['school', 'academy', 'training', 'course', 'student', 'enrollment', 'tuition', 'مدرسة', 'أكاديمية'],
      countryCodes: [],
      sizeBands: ['small', 'medium'],
      matchScore: 75,
      modules: [
        { code: 'contacts',          required: true, reason: 'Student + guardian records' },
        { code: 'crm',               required: true, reason: 'Admissions pipeline' },
        { code: 'finance.invoicing', required: true, reason: 'Tuition + fee invoicing' },
        { code: 'hrms.employees',    required: true, reason: 'Teachers + staff' },
      ],
      workflowTemplates: [
        { templateCode: 'admission_to_enrollment', autoActivate: true },
        { templateCode: 'term_fee_billing',        autoActivate: true },
      ],
      tourCodes: ['add_first_student', 'send_first_invoice'],
      tags: ['education', 'services'],
      icon: 'graduation-cap',
      author: 'Buildlish',
      source: 'system',
    },

    // ── Non-profit / NGO ────────────────────────────────────────────
    {
      xmlid: 'onboarding.recipe_nonprofit_basic',
      code: 'nonprofit_basic',
      name: 'Non-profit / NGO',
      description:
        'Donor registry, donations + receipts, grant tracking, programme spend, volunteer roster.',
      industry: 'nonprofit',
      niche: 'ngo',
      nicheKeywords: ['nonprofit', 'ngo', 'charity', 'donation', 'donor', 'grant', 'volunteer', 'جمعية', 'مؤسسة خيرية'],
      countryCodes: [],
      sizeBands: ['micro', 'small', 'medium'],
      matchScore: 72,
      modules: [
        { code: 'contacts',           required: true,  reason: 'Donors + beneficiaries' },
        { code: 'crm',                required: true,  reason: 'Donor cultivation pipeline' },
        { code: 'finance.accounting', required: true,  reason: 'Fund-restricted accounting + donation receipts' },
        { code: 'hrms.employees',     required: false, reason: 'For paid staff; volunteers via partners' },
      ],
      workflowTemplates: [
        { templateCode: 'donation_to_receipt', autoActivate: true },
        { templateCode: 'grant_application_tracker', autoActivate: false },
      ],
      tourCodes: ['record_first_donation', 'configure_thank_you_email'],
      tags: ['nonprofit', 'fundraising'],
      icon: 'heart',
      author: 'Buildlish',
      source: 'system',
    },

    // ── Marketing / digital agency ──────────────────────────────────
    {
      xmlid: 'onboarding.recipe_digital_agency',
      code: 'digital_agency',
      name: 'Marketing / Digital Agency',
      description:
        'Lead → proposal → retainer / project → timesheet → invoice cycle. UTM-rich attribution for own marketing too.',
      industry: 'consulting',
      niche: 'marketing_agency',
      nicheKeywords: ['agency', 'marketing', 'digital', 'creative', 'studio', 'campaign', 'وكالة تسويق'],
      countryCodes: [],
      sizeBands: ['micro', 'small'],
      matchScore: 80,
      modules: [
        { code: 'crm',                  required: true,  reason: 'Lead pipeline with UTM source attribution' },
        { code: 'projects',             required: true,  reason: 'Per-client project boards' },
        { code: 'finance.invoicing',    required: true,  reason: 'Retainer + project billing' },
        { code: 'marketing',            required: false, reason: "Own-funnel campaigns to grow the agency itself" },
      ],
      workflowTemplates: [
        { templateCode: 'agency_lead_to_retainer', autoActivate: true },
        { templateCode: 'monthly_retainer_invoice', autoActivate: true },
      ],
      surfacedModels: [
        { model: 'CrmLead',  view: 'kanban', menuLabel: 'New business' },
        { model: 'Project',  view: 'kanban', menuLabel: 'Client work' },
        { model: 'Invoice',  view: 'list',   menuLabel: 'Invoices' },
      ],
      tourCodes: ['create_first_lead', 'create_first_project', 'invoice_a_project'],
      tags: ['agency', 'services', 'b2b'],
      icon: 'megaphone',
      author: 'Buildlish',
      source: 'system',
    },
  ],
}
