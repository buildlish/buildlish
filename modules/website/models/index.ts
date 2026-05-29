// ── Public model exports ──
export { WebProject } from './WebProject.model'
export { WebPage } from './WebPage.model'
export { WebBlock } from './WebBlock.model'
export { WebTheme } from './WebTheme.model'
export { WebNavigation } from './WebNavigation.model'
export { WebDomain } from './WebDomain.model'
export { WebMedia } from './WebMedia.model'
export { WebForm } from './WebForm.model'
export { WebFormSubmission } from './WebFormSubmission.model'
export { WebNode } from './WebNode.model'
export { WebSymbol } from './WebSymbol.model'
export { WebStyleToken } from './WebStyleToken.model'
export { WebClass } from './WebClass.model'
export { WebBreakpoint } from './WebBreakpoint.model'
export { WebLayout } from './WebLayout.model'
export { WebRoute } from './WebRoute.model'
export { WebCodeComponent } from './WebCodeComponent.model'
export { WebDataSource } from './WebDataSource.model'
export { WebFunnel } from './WebFunnel.model'
export { WebFunnelStep } from './WebFunnelStep.model'
export { WebAutomation } from './WebAutomation.model'
export { WebDeployment } from './WebDeployment.model'
export { WebAIGeneration } from './WebAIGeneration.model'
export { WebSandbox } from './WebSandbox.model'
export { WebPreviewSession } from './WebPreviewSession.model'
export { WebExportJob } from './WebExportJob.model'

import { WebProject } from './WebProject.model'
import { WebPage } from './WebPage.model'
import { WebBlock } from './WebBlock.model'
import { WebTheme } from './WebTheme.model'
import { WebNavigation } from './WebNavigation.model'
import { WebDomain } from './WebDomain.model'
import { WebMedia } from './WebMedia.model'
import { WebForm } from './WebForm.model'
import { WebFormSubmission } from './WebFormSubmission.model'
import { WebNode } from './WebNode.model'
import { WebSymbol } from './WebSymbol.model'
import { WebStyleToken } from './WebStyleToken.model'
import { WebClass } from './WebClass.model'
import { WebBreakpoint } from './WebBreakpoint.model'
import { WebLayout } from './WebLayout.model'
import { WebRoute } from './WebRoute.model'
import { WebCodeComponent } from './WebCodeComponent.model'
import { WebDataSource } from './WebDataSource.model'
import { WebFunnel } from './WebFunnel.model'
import { WebFunnelStep } from './WebFunnelStep.model'
import { WebAutomation } from './WebAutomation.model'
import { WebDeployment } from './WebDeployment.model'
import { WebAIGeneration } from './WebAIGeneration.model'
import { WebSandbox } from './WebSandbox.model'
import { WebPreviewSession } from './WebPreviewSession.model'
import { WebExportJob } from './WebExportJob.model'

import { ModelRegistry, ViewValidator } from '@buildlish/core'

export const registerWebsiteModels = async (): Promise<void> => {
  // Order matters: a model's referenced tables must already be registered.
  // Cycles broken by loose uuids (see WebPage.rootNodeId, WebSymbol.rootNodeId,
  // WebLayout.rootNodeId).
  const models = [
    // Layer 0 — foundation
    WebProject,
    // Layer 1 — refs project
    WebTheme,
    WebNavigation,
    WebBreakpoint,
    WebStyleToken,
    WebClass,
    WebLayout,
    WebDataSource,
    WebCodeComponent,
    WebAutomation,
    // Layer 2 — refs project + layer 1
    WebPage,
    WebRoute,
    WebFunnel,
    WebFunnelStep,
    WebSymbol,
    // Layer 3 — refs page + symbol + code component
    WebNode,
    // Layer 4 — independent
    WebBlock,
    WebDomain,
    WebMedia,
    WebForm,
    WebFormSubmission,
    // Layer 5 — observability + runtime
    WebDeployment,
    WebAIGeneration,
    WebSandbox,
    WebPreviewSession,
    WebExportJob
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}
