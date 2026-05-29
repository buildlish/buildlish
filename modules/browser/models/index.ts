import { ModelRegistry } from '@buildlish/core'

export { BrowserSession } from './BrowserSession.model'
export { BrowserActionLog } from './BrowserActionLog.model'

import { BrowserSession } from './BrowserSession.model'
import { BrowserActionLog } from './BrowserActionLog.model'

export const registerBrowserModels = async (): Promise<void> => {
  ModelRegistry.register(BrowserSession.getTableName(), BrowserSession)
  ModelRegistry.register(BrowserActionLog.getTableName(), BrowserActionLog)
}
