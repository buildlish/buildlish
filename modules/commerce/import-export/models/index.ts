import { ModelRegistry } from '@buildlish/core'
import { ImportJob } from './ImportJob.model'

export { ImportJob }

export async function registerImportExportModels(): Promise<void> {
  ModelRegistry.register('commerce_import_jobs', ImportJob)
}
