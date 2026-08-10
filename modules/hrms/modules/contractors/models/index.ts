import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ContractorAgency } from './ContractorAgency.model'
export { Contractor } from './Contractor.model'
export { ContractorAssignment } from './ContractorAssignment.model'
export { ContractorTimesheet } from './ContractorTimesheet.model'
export { ContractorInvoice } from './ContractorInvoice.model'

import { ContractorAgency } from './ContractorAgency.model'
import { Contractor } from './Contractor.model'
import { ContractorAssignment } from './ContractorAssignment.model'
import { ContractorTimesheet } from './ContractorTimesheet.model'
import { ContractorInvoice } from './ContractorInvoice.model'

export const registerContractorsModels = async (): Promise<void> => {
  const models = [ContractorAgency, Contractor, ContractorAssignment, ContractorTimesheet, ContractorInvoice]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
