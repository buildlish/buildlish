import type { Express } from '@buildlish/core'
import { registerComposioModels } from './models'
import { BridgeService } from './services/BridgeService'

/**
 * ComposioModule — bridge to Composio's 1000+ SaaS tools.
 *
 *   initialize(): register models, register enabled toolkits' tools
 *                 with MCPServer (read-cached; no network calls).
 *
 * Network calls (catalog sync, action execute, OAuth initiate) are
 * intentionally deferred — see BridgeService for the seams. The
 * module is safe to install today without a Composio API key; tools
 * simply won't appear until a credential + enabled toolkit row exist.
 */
export class ComposioModule {
  async initialize(): Promise<void> {
    await registerComposioModels()
    // Register tools from any already-enabled toolkit cache rows. The
    // live sync is a separate (cron-driven) flow that ships with the
    // network-wiring follow-up.
    await BridgeService.registerEnabledTools()
  }

  async generateApis(_app: Express): Promise<void> {
    // OAuth callback webhook + admin sync endpoint will mount here in
    // the follow-up that wires live Composio HTTP calls.
  }
}

export * from './models'
export { BridgeService } from './services/BridgeService'

export default ComposioModule
