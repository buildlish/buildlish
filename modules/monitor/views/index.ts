import { siteViews } from './site.views'
import { incidentViews } from './incident.views'
import { pageViews } from './page.views'
import { keywordViews } from './keyword.views'
import { utmLinkViews } from './utmlink.views'

export const allViews = [...siteViews, ...incidentViews, ...pageViews, ...keywordViews, ...utmLinkViews]
