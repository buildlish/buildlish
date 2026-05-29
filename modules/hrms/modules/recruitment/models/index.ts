import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { RecruitmentStage } from './RecruitmentStage.model'
export { JobOpening } from './JobOpening.model'
export { Applicant } from './Applicant.model'
export { Interview } from './Interview.model'
export { JobRequisition } from './JobRequisition.model'
export { StaffingPlan } from './StaffingPlan.model'
export { StaffingPlanDetail } from './StaffingPlanDetail.model'
export { JobOffer } from './JobOffer.model'
export { JobOfferTerm } from './JobOfferTerm.model'

import { RecruitmentStage } from './RecruitmentStage.model'
import { JobOpening } from './JobOpening.model'
import { Applicant } from './Applicant.model'
import { Interview } from './Interview.model'
import { JobRequisition } from './JobRequisition.model'
import { StaffingPlan } from './StaffingPlan.model'
import { StaffingPlanDetail } from './StaffingPlanDetail.model'
import { JobOffer } from './JobOffer.model'
import { JobOfferTerm } from './JobOfferTerm.model'

export const registerRecruitmentModels = async (): Promise<void> => {
  const models = [RecruitmentStage, JobOpening, Applicant, Interview, JobRequisition, StaffingPlan, StaffingPlanDetail, JobOffer, JobOfferTerm]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
