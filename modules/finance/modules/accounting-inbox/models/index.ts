import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { InboxItem } from './InboxItem.model'
export { InboxConnection } from './InboxConnection.model'
export { InboxBlocklist } from './InboxBlocklist.model'
export { MatchCandidate } from './MatchCandidate.model'
export { MatchRule } from './MatchRule.model'
export { MatchRun } from './MatchRun.model'
export { MatchLearnedPattern } from './MatchLearnedPattern.model'

import { InboxItem } from './InboxItem.model'
import { InboxConnection } from './InboxConnection.model'
import { InboxBlocklist } from './InboxBlocklist.model'
import { MatchCandidate } from './MatchCandidate.model'
import { MatchRule } from './MatchRule.model'
import { MatchRun } from './MatchRun.model'
import { MatchLearnedPattern } from './MatchLearnedPattern.model'

export const registerAccountingInboxModels = async (): Promise<void> => {
  const models = [InboxConnection, InboxBlocklist, InboxItem, MatchRule, MatchRun, MatchCandidate, MatchLearnedPattern]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
