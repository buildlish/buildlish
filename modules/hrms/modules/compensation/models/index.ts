import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { PayGrade } from './PayGrade.model'
export { SalaryBand } from './SalaryBand.model'
export { SalaryRevision } from './SalaryRevision.model'
export { IncrementCycle } from './IncrementCycle.model'
export { IncrementProposal } from './IncrementProposal.model'
export { Bonus } from './Bonus.model'
export { EquityGrant } from './EquityGrant.model'

import { PayGrade } from './PayGrade.model'
import { SalaryBand } from './SalaryBand.model'
import { SalaryRevision } from './SalaryRevision.model'
import { IncrementCycle } from './IncrementCycle.model'
import { IncrementProposal } from './IncrementProposal.model'
import { Bonus } from './Bonus.model'
import { EquityGrant } from './EquityGrant.model'

export const registerCompensationModels = async (): Promise<void> => {
  const models = [PayGrade, SalaryBand, SalaryRevision, IncrementCycle, IncrementProposal, Bonus, EquityGrant]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
