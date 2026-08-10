import { ModelRegistry } from '@buildlish/core'

export { YahyaChannel } from './YahyaChannel.model'
export { YahyaIdentity } from './YahyaIdentity.model'
export { YahyaConversation } from './YahyaConversation.model'
export { YahyaMessage } from './YahyaMessage.model'
export { Artifact } from './Artifact.model'
export { ArtifactVersion } from './ArtifactVersion.model'
export { ArtifactBranch } from './ArtifactBranch.model'
export { PreviewSession } from './PreviewSession.model'

import { YahyaChannel } from './YahyaChannel.model'
import { YahyaIdentity } from './YahyaIdentity.model'
import { YahyaConversation } from './YahyaConversation.model'
import { YahyaMessage } from './YahyaMessage.model'
import { Artifact } from './Artifact.model'
import { ArtifactVersion } from './ArtifactVersion.model'
import { ArtifactBranch } from './ArtifactBranch.model'
import { PreviewSession } from './PreviewSession.model'

export const registerYahyaModels = async (): Promise<void> => {
  // Original chat / channel models.
  ModelRegistry.register(YahyaChannel.getTableName(), YahyaChannel)
  ModelRegistry.register(YahyaIdentity.getTableName(), YahyaIdentity)
  ModelRegistry.register(YahyaConversation.getTableName(), YahyaConversation)
  ModelRegistry.register(YahyaMessage.getTableName(), YahyaMessage)

  // Artifact + preview models. Order matters for FKs: branches
  // come first because Artifact references branchId.
  ModelRegistry.register('yahya_artifact_branches', ArtifactBranch)
  ModelRegistry.register('yahya_artifacts', Artifact)
  ModelRegistry.register('yahya_artifact_versions', ArtifactVersion)
  ModelRegistry.register('yahya_preview_sessions', PreviewSession)
}
