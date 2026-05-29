import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Workflow } from './Workflow.model'
export { WorkflowExecution } from './WorkflowExecution.model'
export { WorkflowNodeExecution } from './WorkflowNodeExecution.model'
export { WorkflowCredential } from './WorkflowCredential.model'
export { WorkflowApproval } from './WorkflowApproval.model'
export { WorkflowAuditEvent } from './WorkflowAuditEvent.model'
export { WorkflowTemplate } from './WorkflowTemplate.model'

import { Workflow } from './Workflow.model'
import { WorkflowExecution } from './WorkflowExecution.model'
import { WorkflowNodeExecution } from './WorkflowNodeExecution.model'
import { WorkflowCredential } from './WorkflowCredential.model'
import { WorkflowApproval } from './WorkflowApproval.model'
import { WorkflowAuditEvent } from './WorkflowAuditEvent.model'
import { WorkflowTemplate } from './WorkflowTemplate.model'

export const registerWorkflowModels = async (): Promise<void> => {
  const models = [
    Workflow,
    WorkflowExecution,
    WorkflowNodeExecution,
    WorkflowCredential,
    WorkflowApproval,
    WorkflowAuditEvent,
    WorkflowTemplate,
  ]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
