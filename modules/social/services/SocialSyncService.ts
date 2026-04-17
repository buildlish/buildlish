import { logger } from '@buildlish/core'

/**
 * Syncs engagement metrics and inbox data from social platforms.
 * Called by cron jobs on schedule.
 */
export class SocialSyncService {

  /**
   * Sync engagement stats for published posts on a specific account.
   * Called by cron: social_cron_sync_analytics (every 6 hours)
   */
  static async syncPostStats(accountId: string): Promise<void> {
    const { SocialAccount } = await import('../models/SocialAccount.model.js')
    const { SocialPost } = await import('../models/SocialPost.model.js')

    const account = await SocialAccount.findById(accountId)
    if (!account || account.status !== 'active') return

    // Get all published posts for this account from last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const posts = await SocialPost.findAll({
      domain: [
        ['accountId', '=', accountId],
        ['status', '=', 'published'],
        ['publishedAt', '>=', thirtyDaysAgo],
      ],
    })

    logger.info(`Syncing stats for ${posts.length} posts on ${account.platform}/${account.name}`)

    for (const post of posts) {
      try {
        let stats: any = null

        switch (account.platform) {
          case 'twitter':
            stats = await SocialSyncService.fetchTwitterStats(post.platformPostId, account.accessToken)
            break
          case 'linkedin':
            stats = await SocialSyncService.fetchLinkedInStats(post.platformPostId, account.accessToken)
            break
          case 'facebook':
            stats = await SocialSyncService.fetchFacebookStats(post.platformPostId, account.accessToken)
            break
          case 'instagram':
            stats = await SocialSyncService.fetchInstagramStats(post.platformPostId, account.accessToken)
            break
          default:
            continue
        }

        if (stats) {
          await SocialPost.update(post.id, {
            likeCount: stats.likes ?? post.likeCount,
            commentCount: stats.comments ?? post.commentCount,
            shareCount: stats.shares ?? post.shareCount,
            reachCount: stats.reach ?? post.reachCount,
            impressionCount: stats.impressions ?? post.impressionCount,
            clickCount: stats.clicks ?? post.clickCount,
            saveCount: stats.saves ?? post.saveCount,
            engagementRate: stats.engagementRate ?? post.engagementRate,
          })
        }
      } catch (err: any) {
        logger.warn(`Failed to sync stats for post ${post.id}: ${err.message}`)
      }
    }

    await SocialAccount.update(accountId, { lastSyncAt: new Date().toISOString() })
  }

  /**
   * Create daily analytics snapshot for an account.
   * Called by cron: social_cron_daily_snapshot (2am daily)
   */
  static async createDailySnapshot(accountId: string): Promise<void> {
    const { SocialAccount } = await import('../models/SocialAccount.model.js')
    const { SocialAnalyticsSnapshot } = await import('../models/SocialAnalyticsSnapshot.model.js')

    const account = await SocialAccount.findById(accountId)
    if (!account || account.status !== 'active') return

    const today = new Date().toISOString().split('T')[0] // YYYY-MM-DD

    // Check if snapshot already exists for today
    const existing = await SocialAnalyticsSnapshot.findAll({
      domain: [['accountId', '=', accountId], ['date', '=', today]],
      limit: 1,
    })
    if (existing.length > 0) return

    // Get previous snapshot for growth calculation
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    const prevSnapshots = await SocialAnalyticsSnapshot.findAll({
      domain: [['accountId', '=', accountId], ['date', '=', yesterday]],
      limit: 1,
    })
    const prevSnapshot = prevSnapshots[0]

    const followerGrowth = prevSnapshot
      ? (account.followerCount || 0) - (prevSnapshot.followerCount || 0)
      : 0

    await SocialAnalyticsSnapshot.create({
      accountId,
      date: today,
      followerCount: account.followerCount || 0,
      followerGrowth,
      followingCount: account.followingCount || 0,
      postCount: account.postCount || 0,
      // These would be fetched from platform analytics API
      impressions: 0,
      reach: 0,
      engagements: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      profileViews: 0,
      engagementRate: 0,
    })

    logger.info(`Created daily snapshot for ${account.platform}/${account.name}`)
  }

  /**
   * Sync social inbox — fetch new comments/messages from platform.
   * Called by cron: social_cron_sync_inbox (every 5 min)
   */
  static async syncInbox(accountId: string): Promise<void> {
    const { SocialAccount } = await import('../models/SocialAccount.model.js')
    const { SocialComment } = await import('../models/SocialComment.model.js')

    const account = await SocialAccount.findById(accountId)
    if (!account || account.status !== 'active') return

    try {
      let comments: any[] = []

      switch (account.platform) {
        case 'facebook':
        case 'instagram':
          comments = await SocialSyncService.fetchFacebookComments(account)
          break
        case 'twitter':
          comments = await SocialSyncService.fetchTwitterMentions(account)
          break
        case 'linkedin':
          comments = await SocialSyncService.fetchLinkedInComments(account)
          break
      }

      for (const comment of comments) {
        // Check if already imported
        const existing = await SocialComment.findAll({
          domain: [['platformCommentId', '=', comment.platformCommentId]],
          limit: 1,
        })
        if (existing.length > 0) continue

        await SocialComment.create({
          accountId,
          postId: comment.postId || null,
          platformCommentId: comment.platformCommentId,
          platformUserId: comment.platformUserId,
          platformUsername: comment.platformUsername,
          platformUserImage: comment.platformUserImage,
          type: comment.type || 'comment',
          content: comment.content,
          mediaUrl: comment.mediaUrl,
          status: 'new',
          sentiment: 'unknown',
          priority: 'normal',
          likeCount: comment.likeCount || 0,
          platformCreatedAt: comment.createdAt,
        })
      }

      logger.info(`Synced ${comments.length} comments for ${account.platform}/${account.name}`)
    } catch (err: any) {
      logger.error(`Failed to sync inbox for ${accountId}: ${err.message}`)
    }
  }

  /**
   * Refresh OAuth token if expiring soon.
   * Called by cron: social_cron_refresh_tokens (every 12 hours)
   */
  static async refreshTokenIfNeeded(accountId: string): Promise<void> {
    const { SocialAccount } = await import('../models/SocialAccount.model.js')

    const account = await SocialAccount.findById(accountId)
    if (!account || account.status !== 'active') return
    if (!account.tokenExpiresAt || !account.refreshToken) return

    // Refresh if expiring within 24 hours
    const expiresAt = new Date(account.tokenExpiresAt).getTime()
    const threshold = Date.now() + 24 * 60 * 60 * 1000

    if (expiresAt > threshold) return // Still valid

    logger.info(`Refreshing token for ${account.platform}/${account.name}`)

    try {
      let newToken: { accessToken: string; expiresIn: number; refreshToken?: string } | null = null

      switch (account.platform) {
        case 'facebook':
        case 'instagram':
          newToken = await SocialSyncService.refreshFacebookToken(account)
          break
        case 'linkedin':
          newToken = await SocialSyncService.refreshLinkedInToken(account)
          break
        case 'twitter':
          newToken = await SocialSyncService.refreshTwitterToken(account)
          break
      }

      if (newToken) {
        await SocialAccount.update(accountId, {
          accessToken: newToken.accessToken,
          refreshToken: newToken.refreshToken || account.refreshToken,
          tokenExpiresAt: new Date(Date.now() + newToken.expiresIn * 1000).toISOString(),
          status: 'active',
          lastError: null,
        })
        logger.info(`Token refreshed for ${account.platform}/${account.name}`)
      }
    } catch (err: any) {
      await SocialAccount.update(accountId, {
        status: 'expired',
        lastError: `Token refresh failed: ${err.message}`,
      })
      logger.error(`Token refresh failed for ${accountId}: ${err.message}`)
    }
  }

  // ========== Platform-specific API calls ==========

  static async fetchTwitterStats(tweetId: string, accessToken: string): Promise<any> {
    const response = await fetch(
      `https://api.twitter.com/2/tweets/${tweetId}?tweet.fields=public_metrics`,
      { headers: { 'Authorization': `Bearer ${accessToken}` } }
    )
    if (!response.ok) return null
    const data = await response.json()
    const metrics = data.data?.public_metrics
    return metrics ? {
      likes: metrics.like_count,
      comments: metrics.reply_count,
      shares: metrics.retweet_count + (metrics.quote_count || 0),
      impressions: metrics.impression_count,
    } : null
  }

  static async fetchLinkedInStats(postUrn: string, accessToken: string): Promise<any> {
    // LinkedIn requires different endpoint for org vs personal posts
    const response = await fetch(
      `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(postUrn)}`,
      { headers: { 'Authorization': `Bearer ${accessToken}`, 'X-Restli-Protocol-Version': '2.0.0' } }
    )
    if (!response.ok) return null
    const data = await response.json()
    return {
      likes: data.likesSummary?.totalLikes || 0,
      comments: data.commentsSummary?.totalFirstLevelComments || 0,
    }
  }

  static async fetchFacebookStats(postId: string, accessToken: string): Promise<any> {
    const response = await fetch(
      `https://graph.facebook.com/v19.0/${postId}?fields=likes.summary(true),comments.summary(true),shares,insights.metric(post_impressions,post_engaged_users)&access_token=${accessToken}`
    )
    if (!response.ok) return null
    const data = await response.json()
    return {
      likes: data.likes?.summary?.total_count || 0,
      comments: data.comments?.summary?.total_count || 0,
      shares: data.shares?.count || 0,
    }
  }

  static async fetchInstagramStats(mediaId: string, accessToken: string): Promise<any> {
    const response = await fetch(
      `https://graph.facebook.com/v19.0/${mediaId}?fields=like_count,comments_count,impressions,reach,saved,engagement&access_token=${accessToken}`
    )
    if (!response.ok) return null
    const data = await response.json()
    return {
      likes: data.like_count || 0,
      comments: data.comments_count || 0,
      impressions: data.impressions || 0,
      reach: data.reach || 0,
      saves: data.saved || 0,
    }
  }

  static async fetchFacebookComments(account: any): Promise<any[]> {
    // Fetch recent comments on page posts
    const pageId = account.platformPageId
    const response = await fetch(
      `https://graph.facebook.com/v19.0/${pageId}/feed?fields=comments{from,message,created_time}&limit=10&access_token=${account.accessToken}`
    )
    if (!response.ok) return []
    const data = await response.json()
    const comments: any[] = []
    for (const post of (data.data || [])) {
      for (const comment of (post.comments?.data || [])) {
        comments.push({
          platformCommentId: comment.id,
          platformUserId: comment.from?.id,
          platformUsername: comment.from?.name,
          type: 'comment',
          content: comment.message,
          createdAt: comment.created_time,
        })
      }
    }
    return comments
  }

  static async fetchTwitterMentions(account: any): Promise<any[]> {
    const response = await fetch(
      `https://api.twitter.com/2/users/${account.platformUserId}/mentions?tweet.fields=created_at,author_id&max_results=20`,
      { headers: { 'Authorization': `Bearer ${account.accessToken}` } }
    )
    if (!response.ok) return []
    const data = await response.json()
    return (data.data || []).map((tweet: any) => ({
      platformCommentId: tweet.id,
      platformUserId: tweet.author_id,
      platformUsername: '', // Would need users lookup
      type: 'mention',
      content: tweet.text,
      createdAt: tweet.created_at,
    }))
  }

  static async fetchLinkedInComments(account: any): Promise<any[]> {
    // LinkedIn comments API is more complex — requires iterating posts
    return []
  }

  // ========== Token refresh methods ==========

  static async refreshFacebookToken(account: any): Promise<any> {
    const response = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${process.env.FACEBOOK_APP_ID}&client_secret=${process.env.FACEBOOK_APP_SECRET}&fb_exchange_token=${account.accessToken}`
    )
    if (!response.ok) throw new Error('Facebook token refresh failed')
    const data = await response.json()
    return { accessToken: data.access_token, expiresIn: data.expires_in || 5184000 }
  }

  static async refreshLinkedInToken(account: any): Promise<any> {
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: account.refreshToken,
      client_id: process.env.LINKEDIN_CLIENT_ID || '',
      client_secret: process.env.LINKEDIN_CLIENT_SECRET || '',
    })
    const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })
    if (!response.ok) throw new Error('LinkedIn token refresh failed')
    const data = await response.json()
    return { accessToken: data.access_token, expiresIn: data.expires_in, refreshToken: data.refresh_token }
  }

  static async refreshTwitterToken(account: any): Promise<any> {
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: account.refreshToken,
      client_id: process.env.TWITTER_CLIENT_ID || '',
    })
    const response = await fetch('https://api.twitter.com/2/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })
    if (!response.ok) throw new Error('Twitter token refresh failed')
    const data = await response.json()
    return { accessToken: data.access_token, expiresIn: data.expires_in, refreshToken: data.refresh_token }
  }
}
