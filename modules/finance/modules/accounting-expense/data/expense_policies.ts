/**
 * Default expense policies — common caps and rules every org needs.
 * Tenants override per department / role.
 */
export default {
  model: 'acc_expense_policies',
  noupdate: false,
  records: [
    {
      xmlid: 'exp.policy_default',
      code: 'default_employee', name: 'Default employee policy',
      description: 'Baseline expense policy applied when no department-specific policy matches.',
      appliesToDepartmentIds: null, appliesToRoleCodes: null,
      perDayCap: 1500, perTripCap: 25000,
      perCategoryCap: { meals: 350, hotel_per_night: 1200, mileage_per_km: 1.50, taxi: 250, parking: 100, entertainment: 800 },
      receiptRequiredAbove: 100, mileageRatePerKm: 1.50,
      approvalThreshold: 5000, isActive: true,
    },
    {
      xmlid: 'exp.policy_executive',
      code: 'executive', name: 'Executive policy',
      description: 'Higher caps for C-suite and SVPs.',
      appliesToRoleCodes: ['c_suite','svp','vp'],
      perDayCap: 5000, perTripCap: 100000,
      perCategoryCap: { meals: 800, hotel_per_night: 3500, mileage_per_km: 1.50, taxi: 600, entertainment: 3000 },
      receiptRequiredAbove: 250, mileageRatePerKm: 1.50,
      approvalThreshold: 25000, isActive: true,
    },
    {
      xmlid: 'exp.policy_sales',
      code: 'sales_field', name: 'Field sales / client entertainment',
      description: 'Permits client entertainment expenses with higher meals + entertainment caps.',
      appliesToRoleCodes: ['sales_rep','ae','sales_manager'],
      perDayCap: 3000, perTripCap: 50000,
      perCategoryCap: { meals: 600, hotel_per_night: 2000, entertainment: 2500, gifts_per_client: 500 },
      receiptRequiredAbove: 100, mileageRatePerKm: 1.50,
      approvalThreshold: 15000, isActive: true,
    },
    {
      xmlid: 'exp.policy_engineering',
      code: 'engineering_conferences', name: 'Engineering / conferences',
      description: 'Higher allowance for conference attendance + tech tools.',
      appliesToRoleCodes: ['engineer','sde','engineering_manager'],
      perDayCap: 2000, perTripCap: 40000,
      perCategoryCap: { meals: 400, hotel_per_night: 1800, conference_fee: 15000, tech_books: 500 },
      receiptRequiredAbove: 100, mileageRatePerKm: 1.50,
      approvalThreshold: 10000, isActive: true,
    },
  ],
}
