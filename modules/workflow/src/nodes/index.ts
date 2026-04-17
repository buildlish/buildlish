import { NodeRegistry } from '../NodeRegistry'

// Triggers
import { ManualTrigger } from './triggers/ManualTrigger'
import { ScheduleTrigger } from './triggers/ScheduleTrigger'
import { WebhookTrigger } from './triggers/WebhookTrigger'
import { ModelEventTrigger } from './triggers/ModelEventTrigger'
import { McpToolTrigger } from './triggers/McpToolTrigger'

// Logic
import { IfNode } from './logic/IfNode'
import { SwitchNode } from './logic/SwitchNode'
import { FilterNode } from './logic/FilterNode'
import { LoopNode } from './logic/LoopNode'
import { MergeNode } from './logic/MergeNode'
import { WaitNode } from './logic/WaitNode'
import { StopErrorNode } from './logic/StopErrorNode'

// Actions
import { HttpRequestNode } from './actions/HttpRequestNode'
import { CodeNode } from './actions/CodeNode'
import { ModelCrudNode } from './actions/ModelCrudNode'
import { SendEmailNode } from './actions/SendEmailNode'
import { QueueJobNode } from './actions/QueueJobNode'
import { CallWorkflowNode } from './actions/CallWorkflowNode'
import { AiAgentNode } from './actions/AiAgentNode'

// Data
import { SetFieldsNode } from './data/SetFieldsNode'
import { AggregateNode } from './data/AggregateNode'
import { SortNode } from './data/SortNode'
import { RemoveDuplicatesNode } from './data/RemoveDuplicatesNode'

export function registerBuiltinNodes(): void {
  // Triggers
  NodeRegistry.register(new ManualTrigger())
  NodeRegistry.register(new ScheduleTrigger())
  NodeRegistry.register(new WebhookTrigger())
  NodeRegistry.register(new ModelEventTrigger())
  NodeRegistry.register(new McpToolTrigger())

  // Logic
  NodeRegistry.register(new IfNode())
  NodeRegistry.register(new SwitchNode())
  NodeRegistry.register(new FilterNode())
  NodeRegistry.register(new LoopNode())
  NodeRegistry.register(new MergeNode())
  NodeRegistry.register(new WaitNode())
  NodeRegistry.register(new StopErrorNode())

  // Actions
  NodeRegistry.register(new HttpRequestNode())
  NodeRegistry.register(new CodeNode())
  NodeRegistry.register(new ModelCrudNode())
  NodeRegistry.register(new SendEmailNode())
  NodeRegistry.register(new QueueJobNode())
  NodeRegistry.register(new CallWorkflowNode())
  NodeRegistry.register(new AiAgentNode())

  // Data
  NodeRegistry.register(new SetFieldsNode())
  NodeRegistry.register(new AggregateNode())
  NodeRegistry.register(new SortNode())
  NodeRegistry.register(new RemoveDuplicatesNode())
}
