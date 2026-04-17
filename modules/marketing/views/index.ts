import { campaignViews } from './campaign.views'
import { templateViews } from './template.views'
import { audienceViews } from './audience.views'
import { automationViews } from './automation.views'

export const allViews = [...campaignViews, ...templateViews, ...audienceViews, ...automationViews]
