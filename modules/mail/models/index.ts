import { ModelRegistry, ViewValidator } from '@tedred/core'

export { MailMessage } from './MailMessage.model'
export { MailChannel } from './MailChannel.model'
export { MailChannelMember } from './MailChannelMember.model'
export { MailFollower } from './MailFollower.model'

import { MailChannel } from './MailChannel.model'
import { MailChannelMember } from './MailChannelMember.model'
import { MailMessage } from './MailMessage.model'
import { MailFollower } from './MailFollower.model'

export const registerMailModels = async (): Promise<void> => {
  // Order matters: MailChannel first (MailMessage references it)
  const models = [MailChannel, MailChannelMember, MailMessage, MailFollower]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}

registerMailModels().catch(console.error)
