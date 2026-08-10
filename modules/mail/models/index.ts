import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { MailMessage } from './MailMessage.model'
export { MailChannel } from './MailChannel.model'
export { MailChannelMember } from './MailChannelMember.model'
export { MailFollower } from './MailFollower.model'
export { RecordFavourite } from './RecordFavourite.model'
export { RecordShare } from './RecordShare.model'

import { MailChannel } from './MailChannel.model'
import { MailChannelMember } from './MailChannelMember.model'
import { MailMessage } from './MailMessage.model'
import { MailFollower } from './MailFollower.model'
import { RecordFavourite } from './RecordFavourite.model'
import { RecordShare } from './RecordShare.model'

export const registerMailModels = async (): Promise<void> => {
  // Order matters: MailChannel first (MailMessage references it).
  // RecordFavourite / RecordShare are independent of the mail thread
  // tables — they only reference users — so their position in this
  // list is cosmetic.
  const models = [MailChannel, MailChannelMember, MailMessage, MailFollower, RecordFavourite, RecordShare]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
