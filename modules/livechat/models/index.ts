import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { LcChannel } from './LcChannel.model'
export { LcVisitor } from './LcVisitor.model'
export { LcConversation } from './LcConversation.model'
export { LcMessage } from './LcMessage.model'
export { LcBotFlow } from './LcBotFlow.model'
export { LcBotFlowStep } from './LcBotFlowStep.model'
export { LcRoutingRule } from './LcRoutingRule.model'

import { LcChannel } from './LcChannel.model'
import { LcVisitor } from './LcVisitor.model'
import { LcConversation } from './LcConversation.model'
import { LcMessage } from './LcMessage.model'
import { LcBotFlow } from './LcBotFlow.model'
import { LcBotFlowStep } from './LcBotFlowStep.model'
import { LcRoutingRule } from './LcRoutingRule.model'

export const registerLiveChatModels = async (): Promise<void> => {
  const models = [LcChannel, LcVisitor, LcConversation, LcMessage,
                  LcBotFlow, LcBotFlowStep, LcRoutingRule]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
