import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { BusinessProfile } from './BusinessProfile.model'
export { OnboardingSession } from './OnboardingSession.model'
export { OnboardingMessage } from './OnboardingMessage.model'
export { BusinessRecipe } from './BusinessRecipe.model'
export { ConfigurationPlan } from './ConfigurationPlan.model'
export { UiTour } from './UiTour.model'
export { UiTourStep } from './UiTourStep.model'

import { BusinessProfile } from './BusinessProfile.model'
import { OnboardingSession } from './OnboardingSession.model'
import { OnboardingMessage } from './OnboardingMessage.model'
import { BusinessRecipe } from './BusinessRecipe.model'
import { ConfigurationPlan } from './ConfigurationPlan.model'
import { UiTour } from './UiTour.model'
import { UiTourStep } from './UiTourStep.model'

export const registerOnboardingModels = async (): Promise<void> => {
  const models = [
    BusinessProfile,
    OnboardingSession,
    OnboardingMessage,
    BusinessRecipe,
    ConfigurationPlan,
    UiTour,
    UiTourStep,
  ]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
