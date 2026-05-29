import { ModelRegistry } from '@buildlish/core'

export { YahyaChannel } from './YahyaChannel.model'
export { YahyaIdentity } from './YahyaIdentity.model'
export { YahyaConversation } from './YahyaConversation.model'
export { YahyaMessage } from './YahyaMessage.model'

import { YahyaChannel } from './YahyaChannel.model'
import { YahyaIdentity } from './YahyaIdentity.model'
import { YahyaConversation } from './YahyaConversation.model'
import { YahyaMessage } from './YahyaMessage.model'

export const registerYahyaModels = async (): Promise<void> => {
  ModelRegistry.register(YahyaChannel.getTableName(), YahyaChannel)
  ModelRegistry.register(YahyaIdentity.getTableName(), YahyaIdentity)
  ModelRegistry.register(YahyaConversation.getTableName(), YahyaConversation)
  ModelRegistry.register(YahyaMessage.getTableName(), YahyaMessage)
}
