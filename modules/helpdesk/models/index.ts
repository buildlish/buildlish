import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { HelpdeskQueue } from './HelpdeskQueue.model'
export { HelpdeskSlaPolicy } from './HelpdeskSlaPolicy.model'
export { HelpdeskTicket } from './HelpdeskTicket.model'
export { HelpdeskTicketMessage } from './HelpdeskTicketMessage.model'
export { HelpdeskTicketTag } from './HelpdeskTicketTag.model'
export { HelpdeskTicketSatisfaction } from './HelpdeskTicketSatisfaction.model'
export { HelpdeskTicketLink } from './HelpdeskTicketLink.model'
export { HelpdeskCannedResponse } from './HelpdeskCannedResponse.model'

import { HelpdeskQueue } from './HelpdeskQueue.model'
import { HelpdeskSlaPolicy } from './HelpdeskSlaPolicy.model'
import { HelpdeskTicket } from './HelpdeskTicket.model'
import { HelpdeskTicketMessage } from './HelpdeskTicketMessage.model'
import { HelpdeskTicketTag } from './HelpdeskTicketTag.model'
import { HelpdeskTicketSatisfaction } from './HelpdeskTicketSatisfaction.model'
import { HelpdeskTicketLink } from './HelpdeskTicketLink.model'
import { HelpdeskCannedResponse } from './HelpdeskCannedResponse.model'

export const registerHelpdeskModels = async (): Promise<void> => {
  const models = [HelpdeskSlaPolicy, HelpdeskQueue, HelpdeskTicketTag, HelpdeskCannedResponse,
                  HelpdeskTicket, HelpdeskTicketMessage, HelpdeskTicketSatisfaction, HelpdeskTicketLink]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
