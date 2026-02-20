export { webprojectViews } from './webproject.views'
export { webpageViews } from './webpage.views'
export { webblockViews } from './webblock.views'
export { webthemeViews } from './webtheme.views'
export { webnavigationViews } from './webnavigation.views'
export { webdomainViews } from './webdomain.views'
export { webmediaViews } from './webmedia.views'
export { webformViews } from './webform.views'
export { webformsubmissionViews } from './webformsubmission.views'

import { webprojectViews } from './webproject.views'
import { webpageViews } from './webpage.views'
import { webblockViews } from './webblock.views'
import { webthemeViews } from './webtheme.views'
import { webnavigationViews } from './webnavigation.views'
import { webdomainViews } from './webdomain.views'
import { webmediaViews } from './webmedia.views'
import { webformViews } from './webform.views'
import { webformsubmissionViews } from './webformsubmission.views'

export const allWebsiteViews = [
  ...webprojectViews,
  ...webpageViews,
  ...webblockViews,
  ...webthemeViews,
  ...webnavigationViews,
  ...webdomainViews,
  ...webmediaViews,
  ...webformViews,
  ...webformsubmissionViews,
]

export { allWebsiteViews as allViews }
