import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { UtmSource } from './UtmSource.model'
export { UtmMedium } from './UtmMedium.model'
export { UtmCampaign } from './UtmCampaign.model'
export { UtmContent } from './UtmContent.model'
export { UtmTerm } from './UtmTerm.model'

import { UtmSource } from './UtmSource.model'
import { UtmMedium } from './UtmMedium.model'
import { UtmCampaign } from './UtmCampaign.model'
import { UtmContent } from './UtmContent.model'
import { UtmTerm } from './UtmTerm.model'

export const registerUtmModels = async (): Promise<void> => {
  const models = [UtmSource, UtmMedium, UtmCampaign, UtmContent, UtmTerm]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
