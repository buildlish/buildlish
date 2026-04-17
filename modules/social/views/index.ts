import { postViews } from './post.views'
import { accountViews } from './account.views'
import { commentViews } from './comment.views'
import { adCampaignViews } from './adcampaign.views'

export const allViews = [...postViews, ...accountViews, ...commentViews, ...adCampaignViews]
