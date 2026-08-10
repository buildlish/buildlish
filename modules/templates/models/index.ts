import { ModelRegistry } from '@buildlish/core'
import { BusinessTemplate } from './BusinessTemplate.model'
import { TemplateInstance } from './TemplateInstance.model'
import { TemplateRun } from './TemplateRun.model'

export { BusinessTemplate, TemplateInstance, TemplateRun }

export async function registerTemplateModels(): Promise<void> {
  ModelRegistry.register('business_templates', BusinessTemplate)
  ModelRegistry.register('template_instances', TemplateInstance)
  ModelRegistry.register('template_runs', TemplateRun)
}
