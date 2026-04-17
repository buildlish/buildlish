export { WebProject } from './WebProject.model'
export { WebPage } from './WebPage.model'
export { WebBlock } from './WebBlock.model'
export { WebTheme } from './WebTheme.model'
export { WebNavigation } from './WebNavigation.model'
export { WebDomain } from './WebDomain.model'
export { WebMedia } from './WebMedia.model'
export { WebForm } from './WebForm.model'
export { WebFormSubmission } from './WebFormSubmission.model'
import { WebProject } from './WebProject.model'
import { WebPage } from './WebPage.model'
import { WebBlock } from './WebBlock.model'
import { WebTheme } from './WebTheme.model'
import { WebNavigation } from './WebNavigation.model'
import { WebDomain } from './WebDomain.model'
import { WebMedia } from './WebMedia.model'
import { WebForm } from './WebForm.model'
import { WebFormSubmission } from './WebFormSubmission.model'

import { ModelRegistry, ViewValidator } from '@buildlish/core'

export const registerWebsiteModels = async (): Promise<void> => {
  const models = [
    WebProject,
    WebTheme,
    WebNavigation,
    WebPage,
    WebBlock,
    WebDomain,
    WebMedia,
    WebForm,
    WebFormSubmission
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}
