import { ModelRegistry } from '@buildlish/core'

export { LlmProvider } from './LlmProvider.model'
export { LlmCredential } from './LlmCredential.model'
export { AiSkill } from './AiSkill.model'
export { AiAgent } from './AiAgent.model'
export { AiPolicy } from './AiPolicy.model'
export { AiRun } from './AiRun.model'
export { AiToolGrant } from './AiToolGrant.model'
export { AiBudget } from './AiBudget.model'
export { AiMemory } from './AiMemory.model'
export { AiInsightExtractor } from './AiInsightExtractor.model'
export { AiMemoryLink } from './AiMemoryLink.model'
export { AiSuggestion } from './AiSuggestion.model'
export { AiPlan } from './AiPlan.model'

import { LlmProvider } from './LlmProvider.model'
import { LlmCredential } from './LlmCredential.model'
import { AiSkill } from './AiSkill.model'
import { AiAgent } from './AiAgent.model'
import { AiPolicy } from './AiPolicy.model'
import { AiRun } from './AiRun.model'
import { AiToolGrant } from './AiToolGrant.model'
import { AiBudget } from './AiBudget.model'
import { AiMemory } from './AiMemory.model'
import { AiInsightExtractor } from './AiInsightExtractor.model'
import { AiMemoryLink } from './AiMemoryLink.model'
import { AiSuggestion } from './AiSuggestion.model'
import { AiPlan } from './AiPlan.model'

/**
 * Register every model in the AI module with the global ModelRegistry.
 * Called once during AiModule.initialize().
 */
export const registerAiModels = async (): Promise<void> => {
  ModelRegistry.register(LlmProvider.getTableName(), LlmProvider)
  ModelRegistry.register(LlmCredential.getTableName(), LlmCredential)
  ModelRegistry.register(AiSkill.getTableName(), AiSkill)
  ModelRegistry.register(AiAgent.getTableName(), AiAgent)
  ModelRegistry.register(AiPolicy.getTableName(), AiPolicy)
  ModelRegistry.register(AiRun.getTableName(), AiRun)
  ModelRegistry.register(AiToolGrant.getTableName(), AiToolGrant)
  ModelRegistry.register(AiBudget.getTableName(), AiBudget)
  ModelRegistry.register(AiMemory.getTableName(), AiMemory)
  ModelRegistry.register(AiInsightExtractor.getTableName(), AiInsightExtractor)
  ModelRegistry.register(AiMemoryLink.getTableName(), AiMemoryLink)
  ModelRegistry.register(AiSuggestion.getTableName(), AiSuggestion)
  ModelRegistry.register(AiPlan.getTableName(), AiPlan)
}
