import { ModelRegistry } from '@buildlish/core'
import { WebWidgetConnection } from './WebWidgetConnection.model'

export { WebWidgetConnection }

export async function registerWebWidgetModels(): Promise<void> {
  ModelRegistry.register('web_widget_connections', WebWidgetConnection)
}
