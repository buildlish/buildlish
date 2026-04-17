export { makerModelViews } from './makermodel.views'
export { makerFieldViews } from './makerfield.views'
export { makerAutomationViews } from './makerautomation.views'
export { makerCustomizationViews } from './makercustomization.views'

import { makerModelViews } from './makermodel.views'
import { makerFieldViews } from './makerfield.views'
import { makerAutomationViews } from './makerautomation.views'
import { makerCustomizationViews } from './makercustomization.views'

export const allMakerViews = [
  ...makerModelViews,
  ...makerFieldViews,
  ...makerAutomationViews,
  ...makerCustomizationViews,
]

export { allMakerViews as allViews }
