import { ModelRegistry } from '@buildlish/core'
export { TenantEncryptionKey } from './TenantEncryptionKey.model'
import { TenantEncryptionKey } from './TenantEncryptionKey.model'
export const registerEncryptionModels = async (): Promise<void> => {
  ModelRegistry.register(TenantEncryptionKey.getTableName(), TenantEncryptionKey)
}
