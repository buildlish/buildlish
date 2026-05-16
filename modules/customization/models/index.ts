import { ModelRegistry } from '@buildlish/core'

export { CustomizationManifest } from './CustomizationManifest.model'

import { CustomizationManifest } from './CustomizationManifest.model'

export const registerCustomizationModels = async (): Promise<void> => {
  ModelRegistry.register(CustomizationManifest.getTableName(), CustomizationManifest)
}
