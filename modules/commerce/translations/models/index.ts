import { ModelRegistry } from '@buildlish/core'
import { ContentTranslation } from './ContentTranslation.model'

export { ContentTranslation }

export async function registerTranslationModels(): Promise<void> {
  ModelRegistry.register('commerce_content_translations', ContentTranslation)
}
