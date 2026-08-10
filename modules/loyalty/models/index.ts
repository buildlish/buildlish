import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { LoyProgram } from './LoyProgram.model'
export { LoyTier } from './LoyTier.model'
export { LoyMember } from './LoyMember.model'
export { LoyEarnRule } from './LoyEarnRule.model'
export { LoyTransaction } from './LoyTransaction.model'
export { LoyReward } from './LoyReward.model'
export { LoyRedemption } from './LoyRedemption.model'
export { LoyReferral } from './LoyReferral.model'

import { LoyProgram } from './LoyProgram.model'
import { LoyTier } from './LoyTier.model'
import { LoyMember } from './LoyMember.model'
import { LoyEarnRule } from './LoyEarnRule.model'
import { LoyTransaction } from './LoyTransaction.model'
import { LoyReward } from './LoyReward.model'
import { LoyRedemption } from './LoyRedemption.model'
import { LoyReferral } from './LoyReferral.model'

export const registerLoyaltyModels = async (): Promise<void> => {
  const models = [LoyProgram, LoyTier, LoyMember, LoyEarnRule,
                  LoyTransaction, LoyReward, LoyRedemption, LoyReferral]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
