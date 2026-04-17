import { ModelRegistry } from '@buildlish/core'

export { MarketingAudience } from './MarketingAudience.model'
export { MarketingTemplate } from './MarketingTemplate.model'
export { MarketingCampaign } from './MarketingCampaign.model'
export { MarketingCampaignAudience } from './MarketingCampaignAudience.model'
export { MarketingRecipient } from './MarketingRecipient.model'
export { MarketingEvent } from './MarketingEvent.model'
export { MarketingLink } from './MarketingLink.model'
export { MarketingUnsubscribe } from './MarketingUnsubscribe.model'
export { MarketingAutomation } from './MarketingAutomation.model'
export { MarketingAutomationEnrollment } from './MarketingAutomationEnrollment.model'

import { MarketingAudience } from './MarketingAudience.model'
import { MarketingTemplate } from './MarketingTemplate.model'
import { MarketingCampaign } from './MarketingCampaign.model'
import { MarketingCampaignAudience } from './MarketingCampaignAudience.model'
import { MarketingRecipient } from './MarketingRecipient.model'
import { MarketingEvent } from './MarketingEvent.model'
import { MarketingLink } from './MarketingLink.model'
import { MarketingUnsubscribe } from './MarketingUnsubscribe.model'
import { MarketingAutomation } from './MarketingAutomation.model'
import { MarketingAutomationEnrollment } from './MarketingAutomationEnrollment.model'

export const registerMarketingModels = async (): Promise<void> => {
  const models = [
    MarketingAudience,
    MarketingTemplate,
    MarketingCampaign,
    MarketingCampaignAudience,
    MarketingRecipient,
    MarketingEvent,
    MarketingLink,
    MarketingUnsubscribe,
    MarketingAutomation,
    MarketingAutomationEnrollment,
  ]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}
