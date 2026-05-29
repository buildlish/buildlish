import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { BlogCategory } from './BlogCategory.model'
export { BlogTag } from './BlogTag.model'

import { BlogCategory } from './BlogCategory.model'
import { BlogTag } from './BlogTag.model'

export const registerBlogModels = async (): Promise<void> => {
  const models = [
    BlogCategory,
    BlogTag,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
