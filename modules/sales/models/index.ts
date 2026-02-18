import { ModelRegistry } from '@tedred/core'
import { ViewValidator } from '@tedred/core'

// Import all models
export { SalesTeam } from './SalesTeam.model'
export { SalesTeamMember } from './SalesTeamMember.model'
export { SalesQuotation } from './SalesQuotation.model'
export { SalesQuotationLine } from './SalesQuotationLine.model'
export { SalesOrder } from './SalesOrder.model'
export { SalesOrderLine } from './SalesOrderLine.model'

// Import for registration
import { SalesTeam } from './SalesTeam.model'
import { SalesTeamMember } from './SalesTeamMember.model'
import { SalesQuotation } from './SalesQuotation.model'
import { SalesQuotationLine } from './SalesQuotationLine.model'
import { SalesOrder } from './SalesOrder.model'
import { SalesOrderLine } from './SalesOrderLine.model'

// Register all models with the registry
export const registerSalesModels = async (): Promise<void> => {
  const models = [
    SalesTeam,
    SalesTeamMember,
    SalesQuotation,
    SalesQuotationLine,
    SalesOrder,
    SalesOrderLine,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}

// Auto-register on import
registerSalesModels().catch(console.error)
