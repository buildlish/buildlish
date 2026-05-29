import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { InboxItem } from './InboxItem.model'
export { InboxConnection } from './InboxConnection.model'
export { InboxBlocklist } from './InboxBlocklist.model'
export { MatchCandidate } from './MatchCandidate.model'

import { InboxItem } from './InboxItem.model'
import { InboxConnection } from './InboxConnection.model'
import { InboxBlocklist } from './InboxBlocklist.model'
import { MatchCandidate } from './MatchCandidate.model'

export const registerAccountingInboxModels = async (): Promise<void> => {
  const models = [InboxConnection, InboxBlocklist, InboxItem, MatchCandidate]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
