export { providerViews } from './provider.views'
export { templateViews } from './template.views'
export { projectViews } from './project.views'
export { conversationViews } from './conversation.views'
export { artifactViews } from './artifact.views'
export { deploymentViews } from './deployment.views'
export { planViews } from './plan.views'

import { providerViews } from './provider.views'
import { templateViews } from './template.views'
import { projectViews } from './project.views'
import { conversationViews } from './conversation.views'
import { artifactViews } from './artifact.views'
import { deploymentViews } from './deployment.views'
import { planViews } from './plan.views'

export const allBuilderViews = [
  ...providerViews,
  ...templateViews,
  ...projectViews,
  ...conversationViews,
  ...artifactViews,
  ...deploymentViews,
  ...planViews,
]

export { allBuilderViews as allViews }
