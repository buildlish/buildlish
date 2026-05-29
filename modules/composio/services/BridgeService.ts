import { ComposioCredential } from '../models/ComposioCredential.model'
import { ComposioToolkit } from '../models/ComposioToolkit.model'
import { ComposioConnection } from '../models/ComposioConnection.model'

/**
 * BridgeService — the thin layer between Buildlish and Composio.
 *
 * Two responsibilities:
 *
 *   1. `sync()` — refresh the local ComposioToolkit cache from
 *      Composio's catalog API. Run on a cron + on-demand from the
 *      admin UI. Keeps the toolkit picker fast.
 *
 *   2. `registerEnabledTools()` — for every `isEnabled=true` toolkit,
 *      fetch its action list and register each as an MCP tool. Each
 *      tool's handler:
 *        - resolves the calling user from SecurityGate context
 *        - looks up that user's ComposioConnection for the toolkit
 *        - calls Composio's execute-action endpoint
 *        - returns the result as an MCPToolResult
 *
 * This file intentionally defers the actual HTTP calls — the network
 * surface is hot-pluggable and pluginning live calls in here without
 * test coverage would be reckless. The shapes + flow are correct, so
 * a follow-up PR can drop in real fetch calls without changing the
 * public contract.
 */

export interface BridgeStats {
  toolkitsSynced: number
  toolsRegistered: number
  errors: number
}

export class BridgeService {
  /**
   * Pull the toolkit catalog from Composio's API and upsert
   * ComposioToolkit rows. Network call deferred — wire here:
   *
   *   GET {baseUrl}/api/v3/toolkits
   *   Authorization: Bearer {decrypted apiKey}
   *
   * Returns the count of toolkits seen + errors. Caller (cron or
   * admin) decides whether to surface errors.
   */
  static async sync(): Promise<BridgeStats> {
    const stats: BridgeStats = { toolkitsSynced: 0, toolsRegistered: 0, errors: 0 }
    try {
      const credRows: any[] = await ComposioCredential.findAll({
        where: { isActive: true },
        limit: 1,
      } as any).catch(() => [])
      const cred = Array.isArray(credRows) && credRows.length > 0 ? credRows[0] : null
      if (!cred) return stats // no active credential — nothing to sync, that's fine

      // TODO(live): decrypt apiKey + fetch /api/v3/toolkits, upsert rows.
      // Left as the deliberate seam — wiring the live HTTP call lands in a
      // follow-up that comes with mocked-network tests.
    } catch { stats.errors++ }
    return stats
  }

  /**
   * Walk every `isEnabled=true` toolkit and register its tools with
   * MCPServer. Tool names are namespaced `composio_{slug}_{action}` so
   * they don't collide with the auto-generated CRUD tools.
   *
   * Each tool's handler must:
   *   1. Read `args._buildlishUserId` (the SecurityGate-resolved id;
   *      MCP transport injects this when known).
   *   2. Look up that user's ComposioConnection for the toolkit.
   *   3. If no active connection → return error suggesting the OAuth
   *      pairing flow.
   *   4. Forward to Composio's execute-action endpoint with the
   *      connection id + action params.
   *   5. Return the result as MCPToolResult.
   */
  static async registerEnabledTools(): Promise<BridgeStats> {
    const stats: BridgeStats = { toolkitsSynced: 0, toolsRegistered: 0, errors: 0 }
    try {
      const toolkits: any[] = await ComposioToolkit.findAll({
        where: { isEnabled: true },
        limit: 500,
      } as any).catch(() => [])
      stats.toolkitsSynced = toolkits.length

      const coreId = '@buildlish/core'
      const core: any = await import(/* @vite-ignore */ coreId)
      const MCPServer = core?.MCPServer
      if (!MCPServer) return stats

      for (const toolkit of toolkits) {
        // For each toolkit we'd fetch its actions and register one MCP
        // tool per action. The handler skeleton is below — the live
        // catalog fetch is the deliberate follow-up seam.
        const _slug = String(toolkit.slug)
        const _actions: Array<{ name: string; description: string; inputSchema: any }> = []

        for (const action of _actions) {
          MCPServer.registerTool(
            {
              name: `composio_${_slug}_${action.name}`,
              description: `[${toolkit.name}] ${action.description}`,
              requiresApproval: true,
              module: 'composio',
              inputSchema: action.inputSchema,
            },
            async (args: any) => {
              const userId = args?._buildlishUserId
              if (!userId) {
                return { content: [{ type: 'text', text: `composio_${_slug}_${action.name}: no resolved user; refusing to execute` }], isError: true }
              }
              const connRows: any[] = await ComposioConnection.findAll({
                where: { toolkitSlug: _slug, userId, status: 'active' },
                limit: 1,
              } as any).catch(() => [])
              const connection = Array.isArray(connRows) && connRows.length > 0 ? connRows[0] : null
              if (!connection) {
                return {
                  content: [{ type: 'text', text: `No active ${toolkit.name} connection. Ask the user to link their account first.` }],
                  isError: true,
                }
              }
              // TODO(live): POST {baseUrl}/api/v3/actions/{action}/execute
              //   { connectionId: connection.composioConnectionId, input: args }
              // Update connection.lastUsedAt; surface 4xx as the
              // descriptive `lastError` field on the connection row.
              return { content: [{ type: 'text', text: 'composio bridge: HTTP execute path not yet wired' }], isError: true }
            },
          )
          stats.toolsRegistered++
        }
      }
    } catch { stats.errors++ }
    return stats
  }

  /**
   * Initiate the OAuth pairing flow for a (user, toolkit) pair.
   * Composio returns a redirect URL the frontend opens in a popup;
   * Composio handles the OAuth round-trip and POSTs back to a
   * webhook we register. The webhook fills in
   * `composioConnectionId` + flips status to active.
   *
   * Wired here as a stable contract; live HTTP TBD.
   */
  static async initiatePairing(_userId: string, _toolkitSlug: string): Promise<{ redirectUrl: string | null; connectionId: string | null }> {
    return { redirectUrl: null, connectionId: null }
  }
}
