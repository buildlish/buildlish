import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ProjectClientUser } from './ProjectClientUser.model'
export { ProjectPortalAccessToken } from './ProjectPortalAccessToken.model'
export { ProjectPortalVisit } from './ProjectPortalVisit.model'
export { ProjectPortalFeedback } from './ProjectPortalFeedback.model'

import { ProjectClientUser } from './ProjectClientUser.model'
import { ProjectPortalAccessToken } from './ProjectPortalAccessToken.model'
import { ProjectPortalVisit } from './ProjectPortalVisit.model'
import { ProjectPortalFeedback } from './ProjectPortalFeedback.model'

export const registerProjectPortalModels = async (): Promise<void> => {
  const models = [
    ProjectClientUser,
    ProjectPortalAccessToken,
    ProjectPortalVisit,
    ProjectPortalFeedback,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
