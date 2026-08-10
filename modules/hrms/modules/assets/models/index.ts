import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { AssetCategory } from './AssetCategory.model'
export { AssetProvisioningRule } from './AssetProvisioningRule.model'
export { Asset } from './Asset.model'
export { AssetAssignment } from './AssetAssignment.model'
export { AssetRequest } from './AssetRequest.model'

import { AssetCategory } from './AssetCategory.model'
import { AssetProvisioningRule } from './AssetProvisioningRule.model'
import { Asset } from './Asset.model'
import { AssetAssignment } from './AssetAssignment.model'
import { AssetRequest } from './AssetRequest.model'

export const registerAssetsModels = async (): Promise<void> => {
  const models = [AssetCategory, AssetProvisioningRule, Asset, AssetAssignment, AssetRequest]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
