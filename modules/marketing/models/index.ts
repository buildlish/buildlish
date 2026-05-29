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
export { MarketingList } from './MarketingList.model'
export { MarketingContact } from './MarketingContact.model'
export { MarketingListContact } from './MarketingListContact.model'
export { MarketingBlacklist } from './MarketingBlacklist.model'
export { MarketingConsentLog } from './MarketingConsentLog.model'
export { MarketingBounce } from './MarketingBounce.model'
export { MarketingMailServer } from './MarketingMailServer.model'
export { MarketingSegment } from './MarketingSegment.model'
export { MarketingForm } from './MarketingForm.model'
export { MarketingFormSubmission } from './MarketingFormSubmission.model'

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
import { MarketingList } from './MarketingList.model'
import { MarketingContact } from './MarketingContact.model'
import { MarketingListContact } from './MarketingListContact.model'
import { MarketingBlacklist } from './MarketingBlacklist.model'
import { MarketingConsentLog } from './MarketingConsentLog.model'
import { MarketingBounce } from './MarketingBounce.model'
import { MarketingMailServer } from './MarketingMailServer.model'
import { MarketingSegment } from './MarketingSegment.model'
import { MarketingForm } from './MarketingForm.model'
import { MarketingFormSubmission } from './MarketingFormSubmission.model'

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
    MarketingList,
    MarketingContact,
    MarketingListContact,
    MarketingBlacklist,
    MarketingConsentLog,
    MarketingBounce,
    MarketingMailServer,
    MarketingSegment,
    MarketingForm,
    MarketingFormSubmission,
  ]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}
