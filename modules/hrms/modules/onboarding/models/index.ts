import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { OnboardingTemplate } from './OnboardingTemplate.model'
export { OnboardingTemplateTask } from './OnboardingTemplateTask.model'
export { OnboardingPlan } from './OnboardingPlan.model'
export { OnboardingTask } from './OnboardingTask.model'
export { ExitInterview } from './ExitInterview.model'

import { OnboardingTemplate } from './OnboardingTemplate.model'
import { OnboardingTemplateTask } from './OnboardingTemplateTask.model'
import { OnboardingPlan } from './OnboardingPlan.model'
import { OnboardingTask } from './OnboardingTask.model'
import { ExitInterview } from './ExitInterview.model'

export const registerOnboardingModels = async (): Promise<void> => {
  const models = [OnboardingTemplate, OnboardingTemplateTask, OnboardingPlan, OnboardingTask, ExitInterview]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
