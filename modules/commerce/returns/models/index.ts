import { ModelRegistry } from '@buildlish/core'
import { Return } from './Return.model'
import { ReturnLine } from './ReturnLine.model'
import { ReturnReason } from './ReturnReason.model'

export { Return, ReturnLine, ReturnReason }

export async function registerReturnModels(): Promise<void> {
  ModelRegistry.register('commerce_return_reasons', ReturnReason)
  ModelRegistry.register('commerce_returns',        Return)
  ModelRegistry.register('commerce_return_lines',   ReturnLine)
}
