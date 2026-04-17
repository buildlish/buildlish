import { ModelRegistry } from '@buildlish/core'

export { SocialAccount } from './SocialAccount.model'
export { SocialPost } from './SocialPost.model'
export { SocialComment } from './SocialComment.model'
export { SocialAdCampaign } from './SocialAdCampaign.model'
export { SocialAnalyticsSnapshot } from './SocialAnalyticsSnapshot.model'
export { SocialHashtag } from './SocialHashtag.model'

import { SocialAccount } from './SocialAccount.model'
import { SocialPost } from './SocialPost.model'
import { SocialComment } from './SocialComment.model'
import { SocialAdCampaign } from './SocialAdCampaign.model'
import { SocialAnalyticsSnapshot } from './SocialAnalyticsSnapshot.model'
import { SocialHashtag } from './SocialHashtag.model'

export const registerSocialModels = async (): Promise<void> => {
  ModelRegistry.register(SocialAccount.getTableName(), SocialAccount)
  ModelRegistry.register(SocialPost.getTableName(), SocialPost)
  ModelRegistry.register(SocialComment.getTableName(), SocialComment)
  ModelRegistry.register(SocialAdCampaign.getTableName(), SocialAdCampaign)
  ModelRegistry.register(SocialAnalyticsSnapshot.getTableName(), SocialAnalyticsSnapshot)
  ModelRegistry.register(SocialHashtag.getTableName(), SocialHashtag)
}
