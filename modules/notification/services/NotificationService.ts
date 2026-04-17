import { ModelRegistry, logger, websocketService } from '@buildlish/core'

export interface CreateNotificationPayload {
  user_id: string
  title: string
  body?: string
  type?: 'info' | 'success' | 'warning' | 'error' | 'system'
  model?: string
  record_id?: string
  metadata?: Record<string, any>
}

export class NotificationService {
  private static getModel() {
    return ModelRegistry.getAllModels().get('notifications')
  }

  static async create(payload: CreateNotificationPayload): Promise<any> {
    const NotificationModel = this.getModel()
    if (!NotificationModel) throw new Error('Notification model not registered')

    const notification = await NotificationModel.create({
      ...payload,
      type: payload.type || 'info',
      is_read: false,
    })

    websocketService.emitToUser(payload.user_id, 'notification:new', notification)
    return notification
  }

  static async createForUsers(
    userIds: string[],
    data: Omit<CreateNotificationPayload, 'user_id'>
  ): Promise<void> {
    for (const userId of userIds) {
      try {
        await this.create({ ...data, user_id: userId })
      } catch (e) {
        logger.error(`Failed to create notification for user ${userId}`, e)
      }
    }
  }

  static async markRead(notificationId: string, userId: string): Promise<any> {
    const NotificationModel = this.getModel()
    if (!NotificationModel) throw new Error('Notification model not registered')

    const updated = await NotificationModel.update(notificationId, {
      is_read: true,
      read_at: new Date(),
    })

    websocketService.emitToUser(userId, 'notification:read', { id: notificationId })
    return updated
  }

  static async markAllRead(userId: string): Promise<number> {
    const NotificationModel = this.getModel()
    if (!NotificationModel) throw new Error('Notification model not registered')

    const unread = await NotificationModel.findAll({
      where: { user_id: userId, is_read: false },
      limit: 500,
    })

    const now = new Date()
    for (const n of unread as any[]) {
      await NotificationModel.update(n.id, { is_read: true, read_at: now })
    }

    websocketService.emitToUser(userId, 'notification:all_read', {})
    return (unread as any[]).length
  }

  static async getUnreadCount(userId: string): Promise<number> {
    const NotificationModel = this.getModel()
    if (!NotificationModel) return 0
    return await NotificationModel.count({ user_id: userId, is_read: false })
  }

  static async getUserNotifications(
    userId: string,
    options: { limit?: number; offset?: number; unreadOnly?: boolean } = {}
  ): Promise<{ data: any[]; total: number }> {
    const NotificationModel = this.getModel()
    if (!NotificationModel) return { data: [], total: 0 }

    const where: Record<string, any> = { user_id: userId }
    if (options.unreadOnly) where.is_read = false

    const [data, total] = await Promise.all([
      NotificationModel.findAll({
        where,
        limit: options.limit || 20,
        offset: options.offset || 0,
        orderBy: { created_at: 'desc' },
      }),
      NotificationModel.count(where),
    ])

    return { data: data as any[], total }
  }
}
