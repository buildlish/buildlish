import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { SmsProvider } from './SmsProvider.model'
export { SmsNumber } from './SmsNumber.model'
export { SmsTemplate } from './SmsTemplate.model'
export { SmsConversation } from './SmsConversation.model'
export { SmsMessage } from './SmsMessage.model'
export { SmsDeliveryReceipt } from './SmsDeliveryReceipt.model'
export { SmsOptOut } from './SmsOptOut.model'

import { SmsProvider } from './SmsProvider.model'
import { SmsNumber } from './SmsNumber.model'
import { SmsTemplate } from './SmsTemplate.model'
import { SmsConversation } from './SmsConversation.model'
import { SmsMessage } from './SmsMessage.model'
import { SmsDeliveryReceipt } from './SmsDeliveryReceipt.model'
import { SmsOptOut } from './SmsOptOut.model'

export const registerSmsModels = async (): Promise<void> => {
  const models = [SmsProvider, SmsNumber, SmsTemplate, SmsConversation,
                  SmsMessage, SmsDeliveryReceipt, SmsOptOut]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
