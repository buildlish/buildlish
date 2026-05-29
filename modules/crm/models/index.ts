import { ModelRegistry } from '@buildlish/core'

export { CrmPipeline } from './CrmPipeline.model'
export { CrmStage } from './CrmStage.model'
export { CrmLostReason } from './CrmLostReason.model'
export { CrmTag } from './CrmTag.model'
export { CrmLead } from './CrmLead.model'
export { CrmActivity } from './CrmActivity.model'

import { CrmPipeline } from './CrmPipeline.model'
import { CrmStage } from './CrmStage.model'
import { CrmLostReason } from './CrmLostReason.model'
import { CrmTag } from './CrmTag.model'
import { CrmLead } from './CrmLead.model'
import { CrmActivity } from './CrmActivity.model'

// Register in dependency order — parents before children — so FK
// validation never fails on a forward reference.
//
// NOTE: CrmTeam/CrmTeamMember are superseded by `ops_sales_teams` (the
// enhanced SalesTeam in operations.sales) and CrmSource/CrmCampaign are
// superseded by `ops_utm_sources` / `ops_utm_campaigns` (operations.utm).
// CrmLead's teamId/sourceId/campaignId fields now reference those tables.
export const registerCrmModels = async (): Promise<void> => {
  ModelRegistry.register(CrmPipeline.getTableName(), CrmPipeline)
  ModelRegistry.register(CrmStage.getTableName(), CrmStage)
  ModelRegistry.register(CrmLostReason.getTableName(), CrmLostReason)
  ModelRegistry.register(CrmTag.getTableName(), CrmTag)
  ModelRegistry.register(CrmLead.getTableName(), CrmLead)
  ModelRegistry.register(CrmActivity.getTableName(), CrmActivity)
}
