import { BaseModel, Model } from '@buildlish/core'

/**
 * Payslip Line — one computed amount on a payslip (one per StructureLine).
 *
 * Snapshots the component's name, code, type, and the computed amount so
 * the payslip stays interpretable forever, even if the source component
 * is later renamed or its rate changes.
 */
@Model({
  tableName: 'hr_payslip_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PayslipLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    payslipId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_payslips', field: 'id', onDelete: 'CASCADE' },
    },
    componentId: { type: 'uuid', reference: { table: 'hr_salary_components', field: 'id', onDelete: 'SET NULL' } },

    // Snapshot (component may be renamed; this stays)
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    componentType: {
      type: 'enum',
      enumName: 'hr_payslip_line_type_enum',
      enum: ['earning', 'deduction', 'tax', 'contribution', 'reimbursement', 'loan'],
      required: true,
    },

    sequence: { type: 'integer', default: 10 },

    // Computation trace
    computeMethod: { type: 'string', length: 60 },                         // 'fixed' | 'percent_of_basic' | ...
    rate: { type: 'decimal', precision: 8, scale: 5 },
    base: { type: 'decimal', precision: 18, scale: 4 },
    quantity: { type: 'decimal', precision: 18, scale: 4 },
    amount: { type: 'decimal', precision: 18, scale: 4, default: '0', required: true },

    appearsOnPayslip: { type: 'boolean', default: true },
    includeInGross: { type: 'boolean', default: true },
    includeInTaxable: { type: 'boolean', default: true },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['payslipId', 'sequence'] },
    { columns: ['componentId'] },
    { columns: ['code'] },
  ]
}
