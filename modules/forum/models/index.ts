import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ForumCommunity } from './ForumCommunity.model'
export { ForumCategory } from './ForumCategory.model'
export { ForumPost } from './ForumPost.model'
export { ForumComment } from './ForumComment.model'
export { ForumVote } from './ForumVote.model'
export { ForumBadge } from './ForumBadge.model'
export { ForumMemberProfile } from './ForumMemberProfile.model'
export { ForumModerationAction } from './ForumModerationAction.model'

import { ForumCommunity } from './ForumCommunity.model'
import { ForumCategory } from './ForumCategory.model'
import { ForumPost } from './ForumPost.model'
import { ForumComment } from './ForumComment.model'
import { ForumVote } from './ForumVote.model'
import { ForumBadge } from './ForumBadge.model'
import { ForumMemberProfile } from './ForumMemberProfile.model'
import { ForumModerationAction } from './ForumModerationAction.model'

export const registerForumModels = async (): Promise<void> => {
  const models = [ForumCommunity, ForumCategory, ForumPost, ForumComment,
                  ForumVote, ForumBadge, ForumMemberProfile, ForumModerationAction]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
