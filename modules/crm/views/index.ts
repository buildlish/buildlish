export { leadViews } from './lead.views'
export { stageViews } from './stage.views'
export { tagViews } from './tag.views'
export { activityViews } from './activity.views'

import { leadViews } from './lead.views'
import { stageViews } from './stage.views'
import { tagViews } from './tag.views'
import { activityViews } from './activity.views'

export const allCrmViews = [
  ...leadViews,
  ...stageViews,
  ...tagViews,
  ...activityViews,
]

export { allCrmViews as allViews }
