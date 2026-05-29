export { EncryptionKey } from './EncryptionKey.model'
export { SecretVault } from './SecretVault.model'
export { Secret } from './Secret.model'
export { SecretShare } from './SecretShare.model'
export { SecretAccessLog } from './SecretAccessLog.model'

import { EncryptionKey } from './EncryptionKey.model'
import { SecretVault } from './SecretVault.model'
import { Secret } from './Secret.model'
import { SecretShare } from './SecretShare.model'
import { SecretAccessLog } from './SecretAccessLog.model'

import { ModelRegistry, ViewValidator } from '@buildlish/core'

export const registerSecretsModels = async (): Promise<void> => {
  // Foundation order — EncryptionKey before everything else so Secret's FK resolves.
  const models = [
    EncryptionKey,
    SecretVault,
    Secret,
    SecretShare,
    SecretAccessLog,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}
