import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { SalaryComponent } from './SalaryComponent.model'
export { SalaryStructure } from './SalaryStructure.model'
export { StructureLine } from './StructureLine.model'
export { PayrollRun } from './PayrollRun.model'
export { Payslip } from './Payslip.model'
export { PayslipLine } from './PayslipLine.model'
export { IncomeTaxSlab } from './IncomeTaxSlab.model'
export { PayrollPeriod } from './PayrollPeriod.model'
export { GratuityRule } from './GratuityRule.model'
export { Gratuity } from './Gratuity.model'
export { AdditionalSalary } from './AdditionalSalary.model'
export { Arrear } from './Arrear.model'

import { SalaryComponent } from './SalaryComponent.model'
import { SalaryStructure } from './SalaryStructure.model'
import { StructureLine } from './StructureLine.model'
import { PayrollRun } from './PayrollRun.model'
import { Payslip } from './Payslip.model'
import { PayslipLine } from './PayslipLine.model'
import { IncomeTaxSlab } from './IncomeTaxSlab.model'
import { PayrollPeriod } from './PayrollPeriod.model'
import { GratuityRule } from './GratuityRule.model'
import { Gratuity } from './Gratuity.model'
import { AdditionalSalary } from './AdditionalSalary.model'
import { Arrear } from './Arrear.model'

export const registerPayrollModels = async (): Promise<void> => {
  const models = [SalaryComponent, SalaryStructure, StructureLine, PayrollRun, Payslip, PayslipLine, IncomeTaxSlab, PayrollPeriod, GratuityRule, Gratuity, AdditionalSalary, Arrear]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
