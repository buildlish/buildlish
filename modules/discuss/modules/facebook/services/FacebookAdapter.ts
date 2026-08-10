import type { NormalizedInbound, WebhookContext } from '@buildlish/module-discuss'
import { BaseMetaAdapter, MetaGraphClient } from '@buildlish/module-discuss-meta'

/**
 * FacebookAdapter — Facebook Page feed: comments on the Page's
 * posts (and mentions). This is the one Meta child that does NOT
 * fit the Messenger Send-API shape, so it inherits the credential
 * resolution + Graph client from BaseMetaAdapter but overrides the
 * webhook + send paths:
 *
 *   • Inbound  — `entry[].changes[]` with field `feed`, item
 *                `comment`, verb `add`. One conversation per POST
 *                (the thread of comments under it); each comment is
 *                a message.
 *   • Outbound — reply via `/{commentId}/comments`. The target is
 *                `message.metadata.replyToCommentId` when set,
 *                otherwise the post id (a top-level comment).
 *
 * Private replies (a Messenger DM from a comment) are available via
 * `message.metadata.privateReply = true`.
 */
class FacebookAdapterImpl extends BaseMetaAdapter {
  code = 'facebook_graph'
  displayName = 'Facebook Page (feed & comments)'
  platform = 'facebook' as const
  kinds = ['facebook']

  capabilities = {
    send_text: true,
    send_media: false,
    buttons: false,
    reactions: false,
    threads: true,        // a post is a thread of comments
    read_receipts: false,
    typing_indicator: false,
  }

  override async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const body = req?.body ?? {}
    const entries = Array.isArray(body?.entry) ? body.entry : []
    for (const entry of entries) {
      for (const change of (entry?.changes ?? [])) {
        if (change?.field !== 'feed') continue
        const v = change.value ?? {}
        // Only react to newly added comments from someone other than
        // the Page itself.
        if (v.item !== 'comment' || v.verb !== 'add') continue
        if (v.from?.id && entry.id && String(v.from.id) === String(entry.id)) continue // our own comment

        const inbound = this.normalizeComment(ctx.channel.code, entry, v)
        if (inbound) await ctx.onInbound(inbound)
      }
    }
  }

  private normalizeComment(channelCode: string, entry: any, v: any): NormalizedInbound | null {
    const commentId = String(v.comment_id ?? '')
    if (!commentId) return null
    // Thread by the post so all comments on a post share one
    // conversation. Fall back to the comment id when no post id.
    const postId = String(v.post_id ?? v.parent_id ?? commentId)
    return {
      channelCode,
      externalConversationId: postId,
      externalMessageId: commentId,
      authorExternalId: String(v.from?.id ?? ''),
      authorDisplay: v.from?.name,
      body: v.message ?? '',
      receivedAt: new Date(Number(v.created_time) ? Number(v.created_time) * 1000 : Date.now()).toISOString(),
      raw: { entry, value: v },
    }
  }

  override async send(channel: any, conversation: any, message: any) {
    const conn = await this.resolveConnection(channel.id)
    if (!conn?.pageAccessToken) {
      return { externalMessageId: '', status: 'failed' as const, failureReason: 'Meta connection missing page access token' }
    }
    const meta: any = message?.metadata ?? {}
    const target = String(meta.replyToCommentId || conversation.externalId)

    const result = meta.privateReply
      ? await MetaGraphClient.privateReply(conn.pageAccessToken, target, message?.body || '')
      : await MetaGraphClient.replyToComment(conn.pageAccessToken, target, message?.body || '')

    if (!result.ok) {
      return { externalMessageId: '', status: 'failed' as const, failureReason: result.error }
    }
    return { externalMessageId: result.externalMessageId || '', status: 'sent' as const, sentAt: new Date().toISOString() }
  }
}

export const FacebookAdapter = new FacebookAdapterImpl()
