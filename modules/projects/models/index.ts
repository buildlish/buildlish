import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Project } from './Project.model'
export { ProjectStage } from './ProjectStage.model'
export { ProjectMilestone } from './ProjectMilestone.model'
export { ProjectMember } from './ProjectMember.model'
export { ProjectTask } from './ProjectTask.model'
export { ProjectSprint } from './ProjectSprint.model'
export { ProjectTaskDependency } from './ProjectTaskDependency.model'
export { ProjectRisk } from './ProjectRisk.model'
export { ProjectDocument } from './ProjectDocument.model'
export { ProjectExpense } from './ProjectExpense.model'
export { ProjectTag } from './ProjectTag.model'
export { ProjectUpdate } from './ProjectUpdate.model'
export { ProjectTaskRecurrence } from './ProjectTaskRecurrence.model'
export { ProjectPersonalStage } from './ProjectPersonalStage.model'
export { ProjectCollaborator } from './ProjectCollaborator.model'
export { ProjectTemplate } from './ProjectTemplate.model'
export { ProjectTemplateMilestone } from './ProjectTemplateMilestone.model'
export { ProjectTemplateTask } from './ProjectTemplateTask.model'
export { ProjectBudget } from './ProjectBudget.model'
export { ProjectBudgetLine } from './ProjectBudgetLine.model'
export { ProjectTaskComment } from './ProjectTaskComment.model'
export { ProjectTaskWatcher } from './ProjectTaskWatcher.model'

import { Project } from './Project.model'
import { ProjectStage } from './ProjectStage.model'
import { ProjectMilestone } from './ProjectMilestone.model'
import { ProjectMember } from './ProjectMember.model'
import { ProjectTask } from './ProjectTask.model'
import { ProjectSprint } from './ProjectSprint.model'
import { ProjectTaskDependency } from './ProjectTaskDependency.model'
import { ProjectRisk } from './ProjectRisk.model'
import { ProjectDocument } from './ProjectDocument.model'
import { ProjectExpense } from './ProjectExpense.model'
import { ProjectTag } from './ProjectTag.model'
import { ProjectUpdate } from './ProjectUpdate.model'
import { ProjectTaskRecurrence } from './ProjectTaskRecurrence.model'
import { ProjectPersonalStage } from './ProjectPersonalStage.model'
import { ProjectCollaborator } from './ProjectCollaborator.model'
import { ProjectTemplate } from './ProjectTemplate.model'
import { ProjectTemplateMilestone } from './ProjectTemplateMilestone.model'
import { ProjectTemplateTask } from './ProjectTemplateTask.model'
import { ProjectBudget } from './ProjectBudget.model'
import { ProjectBudgetLine } from './ProjectBudgetLine.model'
import { ProjectTaskComment } from './ProjectTaskComment.model'
import { ProjectTaskWatcher } from './ProjectTaskWatcher.model'

export const registerProjectsModels = async (): Promise<void> => {
  // Order matters: parents before children, referenced before referencing.
  const models = [
    ProjectStage,
    ProjectTag,
    ProjectPersonalStage,
    ProjectTemplate,
    ProjectTemplateMilestone,
    ProjectTemplateTask,
    Project,
    ProjectSprint,
    ProjectMilestone,
    ProjectMember,
    ProjectCollaborator,
    ProjectBudget,
    ProjectBudgetLine,
    ProjectUpdate,
    ProjectTask,
    ProjectTaskRecurrence,
    ProjectTaskDependency,
    ProjectTaskComment,
    ProjectTaskWatcher,
    ProjectRisk,
    ProjectDocument,
    ProjectExpense,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
