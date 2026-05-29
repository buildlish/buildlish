import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Dataset } from './Dataset.model'
export { Dashboard } from './Dashboard.model'
export { Tile } from './Tile.model'
export { DashboardShare } from './DashboardShare.model'
export { ExportJob } from './ExportJob.model'

import { Dataset } from './Dataset.model'
import { Dashboard } from './Dashboard.model'
import { Tile } from './Tile.model'
import { DashboardShare } from './DashboardShare.model'
import { ExportJob } from './ExportJob.model'

export const registerReportingModels = async (): Promise<void> => {
  const models = [Dataset, Dashboard, Tile, DashboardShare, ExportJob]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
