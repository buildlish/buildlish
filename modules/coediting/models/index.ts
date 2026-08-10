import { ModelRegistry } from '@buildlish/core'
export { CoeditDocument } from './CoeditDocument.model'
export { CoeditUpdate } from './CoeditUpdate.model'
import { CoeditDocument } from './CoeditDocument.model'
import { CoeditUpdate } from './CoeditUpdate.model'
export const registerCoeditingModels = async (): Promise<void> => {
  ModelRegistry.register(CoeditDocument.getTableName(), CoeditDocument)
  ModelRegistry.register(CoeditUpdate.getTableName(), CoeditUpdate)
}
