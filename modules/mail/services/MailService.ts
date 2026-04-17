import { ModelRegistry, logger, websocketService, db } from '@buildlish/core'

export class MailService {
  static async postMessage(opts: {
    model: string
    record_id: string
    body: string
    subject?: string
    message_type?: string
    author_id: string
    parent_id?: string
  }): Promise<any> {
    const MailMessageModel = ModelRegistry.getAllModels().get('mail_messages')
    if (!MailMessageModel) throw new Error('MailMessage model not registered')

    const message = await MailMessageModel.create({
      model: opts.model,
      record_id: opts.record_id,
      body: opts.body,
      subject: opts.subject,
      message_type: opts.message_type || 'comment',
      author_id: opts.author_id,
      parent_id: opts.parent_id || null,
      status: 'sent',
    })

    // Notify all followers except the author
    await this.notifyFollowers(opts.model, opts.record_id, opts.author_id, message)

    // Emit via WebSocket for real-time chatter updates
    websocketService.broadcast(`chatter:${opts.model}:${opts.record_id}`, {
      type: 'new_message',
      message,
    })

    return message
  }

  static async postChannelMessage(opts: {
    channel_id: string
    body: string
    author_id: string
    parent_id?: string
  }): Promise<any> {
    const MailMessageModel = ModelRegistry.getAllModels().get('mail_messages')
    const MemberModel = ModelRegistry.getAllModels().get('mail_channel_members')
    if (!MailMessageModel || !MemberModel) throw new Error('Mail models not registered')

    const message = await MailMessageModel.create({
      channel_id: opts.channel_id,
      body: opts.body,
      message_type: 'internal',
      author_id: opts.author_id,
      parent_id: opts.parent_id || null,
      status: 'sent',
    })

    // Notify channel members via WebSocket
    const members = await MemberModel.findAll({ where: { channel_id: opts.channel_id }, limit: 500 })
    const memberIds = (members as any[])
      .map((m: any) => m.user_id)
      .filter((id: string) => id !== opts.author_id)

    websocketService.emitToUsers(memberIds, 'channel:message', {
      channel_id: opts.channel_id,
      message,
    })

    return message
  }

  static async follow(model: string, record_id: string, user_id: string): Promise<any> {
    const FollowerModel = ModelRegistry.getAllModels().get('mail_followers')
    if (!FollowerModel) throw new Error('MailFollower model not registered')

    const existing = await FollowerModel.findAll({
      where: { model, record_id, user_id },
      limit: 1,
    })
    if ((existing as any[]).length > 0) return existing[0]

    return await FollowerModel.create({ model, record_id, user_id })
  }

  static async unfollow(model: string, record_id: string, user_id: string): Promise<boolean> {
    const FollowerModel = ModelRegistry.getAllModels().get('mail_followers')
    if (!FollowerModel) return false

    const existing = await FollowerModel.findAll({
      where: { model, record_id, user_id },
      limit: 1,
    })
    if ((existing as any[]).length === 0) return false

    return await FollowerModel.delete((existing[0] as any).id, true)
  }

  static async getFollowers(model: string, record_id: string): Promise<any[]> {
    try {
      const sql = `
        SELECT mf.*, u.username, u."displayName"
        FROM mail_followers mf
        LEFT JOIN users u ON u.id = mf.user_id
        WHERE mf.model = $1 AND mf.record_id = $2
        ORDER BY mf.created_at ASC
      `
      return await db.getMany(sql, [model, record_id])
    } catch {
      return []
    }
  }

  static async isFollowing(model: string, record_id: string, user_id: string): Promise<boolean> {
    const FollowerModel = ModelRegistry.getAllModels().get('mail_followers')
    if (!FollowerModel) return false

    const existing = await FollowerModel.findAll({
      where: { model, record_id, user_id },
      limit: 1,
    })
    return (existing as any[]).length > 0
  }

  private static async notifyFollowers(
    model: string,
    record_id: string,
    authorId: string,
    message: any
  ): Promise<void> {
    try {
      const followers = await this.getFollowers(model, record_id)
      const followerIds = followers
        .map((f: any) => f.user_id)
        .filter((id: string) => id !== authorId)

      if (followerIds.length === 0) return

      const { NotificationService } = await import('@buildlish/module-notification')

      await NotificationService.createForUsers(followerIds, {
        title: `New message on ${model}`,
        body: message.body?.substring(0, 200),
        type: 'info',
        model,
        record_id,
        metadata: { message_id: message.id },
      })
    } catch (err) {
      logger.error('Failed to notify followers:', err)
    }
  }
}
