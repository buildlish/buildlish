import { campaignViews } from './campaign.views'
import { templateViews } from './template.views'
import { audienceViews } from './audience.views'
import { automationViews } from './automation.views'
import { listViews } from './list.views'
import { contactViews, listContactViews } from './contact.views'
import { blacklistViews, consentLogViews } from './blacklist.views'
import { bounceViews } from './bounce.views'
import { mailServerViews, segmentViews } from './mail_server.views'
import { formViews, formSubmissionViews } from './form.views'

export const allViews = [
  ...campaignViews,
  ...templateViews,
  ...audienceViews,
  ...automationViews,
  ...listViews,
  ...contactViews,
  ...listContactViews,
  ...blacklistViews,
  ...consentLogViews,
  ...bounceViews,
  ...mailServerViews,
  ...segmentViews,
  ...formViews,
  ...formSubmissionViews,
]
