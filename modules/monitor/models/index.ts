export { MonitorSite } from './MonitorSite.model'
export { MonitorCheck } from './MonitorCheck.model'
export { MonitorIncident } from './MonitorIncident.model'
export { MonitorPage } from './MonitorPage.model'
export { MonitorKeyword } from './MonitorKeyword.model'
export { MonitorBacklink } from './MonitorBacklink.model'
export { MonitorCompetitor } from './MonitorCompetitor.model'
export { MonitorUtmLink } from './MonitorUtmLink.model'
import { MonitorSite } from './MonitorSite.model'
import { MonitorCheck } from './MonitorCheck.model'
import { MonitorIncident } from './MonitorIncident.model'
import { MonitorPage } from './MonitorPage.model'
import { MonitorKeyword } from './MonitorKeyword.model'
import { MonitorBacklink } from './MonitorBacklink.model'
import { MonitorCompetitor } from './MonitorCompetitor.model'
import { MonitorUtmLink } from './MonitorUtmLink.model'

import { ModelRegistry, ViewValidator } from '@buildlish/core'

export const registerMonitorModels = async (): Promise<void> => {
  const models = [
    MonitorSite,
    MonitorCheck,
    MonitorIncident,
    MonitorPage,
    MonitorKeyword,
    MonitorBacklink,
    MonitorCompetitor,
    MonitorUtmLink
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}
