import { AdapterRegistry, type InboundEnvelope } from './ChannelAdapter'
import { YahyaChannel } from '../models/YahyaChannel.model'
import { YahyaIdentity } from '../models/YahyaIdentity.model'
import { YahyaConversation } from '../models/YahyaConversation.model'
import { YahyaMessage } from '../models/YahyaMessage.model'

/**
 * YahyaRouter — the gateway pipeline.
 *
 * One method, `handleInbound()`, runs every inbound message through:
 *
 *   1. Channel lookup (by `code` from the URL).
 *   2. Adapter resolution + signature verification.
 *   3. Envelope parsing (adapter-specific).
 *   4. Dedupe (drop messages whose externalId is already in YahyaMessage).
 *   5. Identity lookup (YahyaIdentity by fromExternalId) — populates the
 *      conversation's identity field. Unrecognised senders create a
 *      conversation but it stays in guest mode (no destructive tools).
 *   6. Conversation upsert.
 *   7. Persist the inbound YahyaMessage row.
 *   8. Build a SecurityGate-ready IdentityClaim and hand off to the
 *      ai harness. AgentHarness handles every security check from
 *      there (tool filtering, approval, budget, audit).
 *
 * Outbound delivery is left to the adapter when the harness emits a
 * tool call that resolves to `yahya_send_message`. That keeps the
 * router single-purpose: in only.
 */
export class YahyaRouter {
  /**
   * Process one inbound webhook hit. Returns the list of generated
   * AiRun ids (one per non-duplicate envelope) so the caller can log.
   */
  static async handleInbound(
    channelCode: string,
    headers: Record<string, string>,
    rawBody: string,
    payload: any,
  ): Promise<{ ok: boolean; runIds: string[]; reason?: string; challenge?: string }> {
    // ── 1. Channel lookup ──
    const channels: any[] = await YahyaChannel.findAll({
      where: { code: channelCode, isActive: true },
      limit: 1,
    } as any)
    const channel = Array.isArray(channels) && channels.length > 0 ? channels[0] : null
    if (!channel) return { ok: false, runIds: [], reason: 'unknown or inactive channel' }

    // ── 2. Adapter resolution + signature ──
    const adapter = AdapterRegistry.get(channel.platform)
    if (!adapter) return { ok: false, runIds: [], reason: `no adapter registered for platform "${channel.platform}"` }

    const sigOk = await adapter.verifySignature(channel, headers, rawBody)
    if (!sigOk) return { ok: false, runIds: [], reason: 'signature verification failed' }

    // ── 3. Envelope parsing ──
    // Slack URL verification short-circuit — adapter returns no envelopes
    // and the route layer responds with the challenge value.
    if (payload?.type === 'url_verification' && typeof payload.challenge === 'string') {
      return { ok: true, runIds: [], challenge: payload.challenge }
    }

    const envelopes = await adapter.parseInbound(channel, payload)
    if (envelopes.length === 0) return { ok: true, runIds: [] }

    const runIds: string[] = []

    for (const env of envelopes) {
      const runId = await this.dispatchEnvelope(channel, env)
      if (runId) runIds.push(runId)
    }

    return { ok: true, runIds }
  }

  private static async dispatchEnvelope(channel: any, env: InboundEnvelope): Promise<string | null> {
    // ── 4. Dedupe ──
    const existing: any[] = await YahyaMessage.findAll({
      where: { channelId: channel.id, externalId: env.externalMessageId },
      limit: 1,
    } as any).catch(() => [])
    if (Array.isArray(existing) && existing.length > 0) return null

    // ── 5. Identity lookup ──
    const identityRows: any[] = await YahyaIdentity.findAll({
      where: { channelId: channel.id, externalId: env.fromExternalId, isActive: true },
      limit: 1,
    } as any).catch(() => [])
    const identity = Array.isArray(identityRows) && identityRows.length > 0 ? identityRows[0] : null
    const verified = !!(identity && identity.verifiedAt)

    // ── 6. Conversation upsert ──
    const convRows: any[] = await YahyaConversation.findAll({
      where: { channelId: channel.id, peerRef: env.peerRef },
      limit: 1,
    } as any).catch(() => [])
    let conversation = Array.isArray(convRows) && convRows.length > 0 ? convRows[0] : null
    if (!conversation) {
      conversation = await YahyaConversation.create({
        channelId: channel.id,
        peerRef: env.peerRef,
        title: env.fromDisplayName || env.peerRef,
        agentCode: channel.defaultAgentCode || null,
        identityId: identity?.id || null,
        memory: {},
        status: 'active',
        lastMessageAt: new Date(),
      } as any)
    } else if (!conversation.identityId && identity) {
      // Late identity binding — the conversation existed (guest) before
      // the user paired their account. Patch it now so subsequent runs
      // have an identity to act under.
      await YahyaConversation.update(conversation.id, { identityId: identity.id, lastMessageAt: new Date() } as any)
      conversation.identityId = identity.id
    } else {
      await YahyaConversation.update(conversation.id, { lastMessageAt: new Date() } as any)
    }

    // ── 7. Persist inbound message ──
    const inMsg: any = await YahyaMessage.create({
      conversationId: conversation.id,
      channelId: channel.id,
      direction: 'in',
      kind: 'text',
      externalId: env.externalMessageId,
      fromExternalId: env.fromExternalId,
      identityId: identity?.id || null,
      body: env.body,
      payload: env.raw || null,
    } as any)

    // Approval reply short-circuit — when the inbound is the user's
    // YES/NO reply to a `yahya_post_approval`, we don't start a fresh
    // run; we re-dispatch the original run with the approval recorded.
    //
    // Resolution path:
    //   1. Adapter extracts the approval token from the user's reply.
    //   2. We look up the awaiting YahyaMessage by that token.
    //   3. We mark that message as approved + record who approved.
    //   4. We trigger a synthetic AgentHarness run that carries the
    //      original tool call + args + approval token in `input`. The
    //      agent's prompt is expected to honour the token and execute
    //      without re-prompting (AiToolGrant pins the policy).
    //
    // We deliberately re-trigger via `AgentHarness.run` rather than a
    // dedicated `resume` API — keeps Yahya independent of the harness's
    // internal pause/resume implementation. The price: the agent sees
    // a fresh run-id; we link the two via `metadata.continuesRunId`.
    const approvalToken = (AdapterRegistry.get(channel.platform) as any)?.verifyApprovalReply?.(env)
    if (approvalToken) {
      const pending: any[] = await YahyaMessage.findAll({
        where: { conversationId: conversation.id, awaitingApproval: true },
        // Most recent first — the user usually approves the latest ask.
        orderBy: ['-createdAt'],
        limit: 5,
      } as any).catch(() => [])

      const matched = pending.find(m => (m.payload?.approvalToken === approvalToken))
      if (!matched) {
        // Token didn't line up with anything outstanding — leave a
        // breadcrumb on the inbound message so an operator can trace.
        await YahyaMessage.update(inMsg.id, {
          payload: { ...(inMsg.payload || {}), approvalNote: `no pending message matched token ${approvalToken}` },
        } as any).catch(() => {})
        return null
      }

      // Mark the original prompt resolved so it doesn't match a future
      // reply (defensive — same token shouldn't fire twice).
      await YahyaMessage.update(matched.id, {
        awaitingApproval: false,
        payload: { ...(matched.payload || {}), approvedBy: identity?.id || env.fromExternalId, approvedAt: new Date().toISOString() },
      } as any).catch(() => {})

      try {
        const ai: any = await import('@buildlish/module-ai')
        const claim: any = {
          kind: 'channel_link',
          channelIdentityId: identity?.id,
          userId: identity?.userId,
          tenantId: (identity as any)?.tenantId,
          persona: identity?.personaCode,
        }
        const resolved = ai.SecurityGate.resolveIdentity(claim, `yahya_${channel.platform}`)
        if (!verified) resolved.trusted = false

        const result = await ai.AgentHarness.run(resolved, {
          triggerType: 'yahya_approval_resume',
          triggerRef: inMsg.id,
          agentCode: conversation.agentCode || channel.defaultAgentCode || undefined,
          input: {
            // Synthetic input the agent's prompt knows how to consume:
            // the original tool + args + approval token. The agent
            // should call that tool exactly once and post the result.
            resume: true,
            approvalToken,
            tool: matched.payload?.tool,
            args: matched.payload?.args || {},
            rationale: matched.payload?.rationale,
            conversationId: conversation.id,
            originalMessageId: matched.id,
          },
          metadata: { continuesRunId: matched.runId },
        })
        if (result?.runId) {
          await YahyaMessage.update(inMsg.id, { runId: result.runId } as any).catch(() => {})
          return result.runId
        }
      } catch (err: any) {
        await YahyaMessage.update(inMsg.id, {
          payload: { ...(inMsg.payload || {}), resumeError: err?.message || String(err) },
        } as any).catch(() => {})
      }
      return null
    }

    // ── 8. Hand off to AgentHarness ──
    if (channel.readOnly) return null

    try {
      const ai: any = await import('@buildlish/module-ai')
      const claim: any = {
        kind: 'channel_link',
        channelIdentityId: identity?.id,
        userId: identity?.userId,
        tenantId: (identity as any)?.tenantId,
        persona: identity?.personaCode,
      }
      const resolved = ai.SecurityGate.resolveIdentity(claim, `yahya_${channel.platform}`)
      // Guest mode — verified=false means the harness will deny any
      // tools that mutate. Still useful for read-only Q&A.
      if (!verified) resolved.trusted = false

      const result = await ai.AgentHarness.run(resolved, {
        triggerType: 'yahya_message',
        triggerRef: inMsg.id,
        agentCode: conversation.agentCode || channel.defaultAgentCode || undefined,
        input: { message: env.body, conversationId: conversation.id },
      })

      // Link the run id back onto the message for trace navigation.
      if (result?.runId) {
        await YahyaMessage.update(inMsg.id, { runId: result.runId } as any).catch(() => {})
        return result.runId
      }
      return null
    } catch (err: any) {
      // Harness failed — record on the message for visibility, but don't
      // crash the webhook (Slack would just retry).
      await YahyaMessage.update(inMsg.id, {
        payload: { ...(inMsg.payload || {}), routerError: err?.message || String(err) },
      } as any).catch(() => {})
      return null
    }
  }
}
