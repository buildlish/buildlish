import { ModelRegistry } from '@buildlish/core'

export { SearchIndex } from './SearchIndex.model'

import { SearchIndex } from './SearchIndex.model'

export const registerSearchModels = async (): Promise<void> => {
  ModelRegistry.register(SearchIndex.getTableName(), SearchIndex)
}
