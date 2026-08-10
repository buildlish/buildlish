import { ModelRegistry } from '@buildlish/core'
import { KnowledgeNode } from './KnowledgeNode.model'
import { KnowledgeLink } from './KnowledgeLink.model'
import { KnowledgeEntry } from './KnowledgeEntry.model'
import { KnowledgeCollection } from './KnowledgeCollection.model'
import { KnowledgeTag } from './KnowledgeTag.model'
import { KnowledgeStrategy } from './KnowledgeStrategy.model'
import { KnowledgePlaybook } from './KnowledgePlaybook.model'
import { KnowledgeReport } from './KnowledgeReport.model'
import { KnowledgePinnedExample } from './KnowledgePinnedExample.model'

export {
  KnowledgeNode,
  KnowledgeLink,
  KnowledgeEntry,
  KnowledgeCollection,
  KnowledgeTag,
  KnowledgeStrategy,
  KnowledgePlaybook,
  KnowledgeReport,
  KnowledgePinnedExample,
}

/**
 * Register all knowledge models. Order matters for FK references:
 *   • collections, tags first (referenced by entries)
 *   • nodes before links (links FK to nodes)
 *   • entries / strategies / playbooks / reports after nodes
 *     because their lifecycle hooks create/update nodes
 */
export async function registerKnowledgeModels(): Promise<void> {
  ModelRegistry.register('knowledge_collections', KnowledgeCollection)
  ModelRegistry.register('knowledge_tags', KnowledgeTag)
  ModelRegistry.register('knowledge_nodes', KnowledgeNode)
  ModelRegistry.register('knowledge_links', KnowledgeLink)
  ModelRegistry.register('knowledge_entries', KnowledgeEntry)
  ModelRegistry.register('knowledge_strategies', KnowledgeStrategy)
  ModelRegistry.register('knowledge_playbooks', KnowledgePlaybook)
  ModelRegistry.register('knowledge_reports', KnowledgeReport)
  ModelRegistry.register('knowledge_pinned_examples', KnowledgePinnedExample)
}
