import { logger } from '@buildlish/core'

/**
 * Social media publishing service.
 * Routes post publishing to the correct platform provider.
 *
 * Integration flow:
 * 1. User creates SocialPost with content + accountId
 * 2. User clicks "Publish Now" or post reaches scheduledAt
 * 3. Cron/action creates QueueJob → QueueProcessor calls SocialPublisher.publish()
 * 4. SocialPublisher routes to correct platform API
 * 5. Platform returns platformPostId → saved to SocialPost
 * 6. Cron syncs engagement stats back periodically
 */
export class SocialPublisher {

  /**
   * Publish a post to its assigned social account's platform.
   */
  static async publish(postId: string): Promise<void> {
    const { SocialPost } = await import('../models/SocialPost.model.js')
    const { SocialAccount } = await import('../models/SocialAccount.model.js')

    const post = await SocialPost.findById(postId)
    if (!post) throw new Error(`Post ${postId} not found`)

    const account = await SocialAccount.findById(post.accountId)
    if (!account) throw new Error(`Account ${post.accountId} not found`)
    if (account.status !== 'active') throw new Error(`Account ${account.name} is ${account.status}`)

    // Mark as publishing
    await SocialPost.update(postId, { status: 'publishing' })

    try {
      let result: { platformPostId: string; platformUrl: string }

      switch (account.platform) {
        case 'twitter':
          result = await SocialPublisher.publishToTwitter(post, account)
          break
        case 'linkedin':
          result = await SocialPublisher.publishToLinkedIn(post, account)
          break
        case 'facebook':
          result = await SocialPublisher.publishToFacebook(post, account)
          break
        case 'instagram':
          result = await SocialPublisher.publishToInstagram(post, account)
          break
        case 'tiktok':
          result = await SocialPublisher.publishToTikTok(post, account)
          break
        case 'youtube':
          result = await SocialPublisher.publishToYouTube(post, account)
          break
        case 'pinterest':
          result = await SocialPublisher.publishToPinterest(post, account)
          break
        default:
          throw new Error(`Unsupported platform: ${account.platform}`)
      }

      // Mark as published
      await SocialPost.update(postId, {
        status: 'published',
        publishedAt: new Date().toISOString(),
        platformPostId: result.platformPostId,
        platformUrl: result.platformUrl,
      })

      // Update account last sync
      await SocialAccount.update(account.id, { lastSyncAt: new Date().toISOString() })

      logger.info(`Published post ${postId} to ${account.platform} (${result.platformPostId})`)
    } catch (err: any) {
      await SocialPost.update(postId, {
        status: 'failed',
        errorMessage: err.message,
      })
      logger.error(`Failed to publish post ${postId} to ${account.platform}: ${err.message}`)
      throw err
    }
  }

  /**
   * Publish to multiple accounts at once (cross-posting).
   * Creates child posts for each account.
   */
  static async publishToMultipleAccounts(parentPostId: string, accountIds: string[]): Promise<void> {
    const { SocialPost } = await import('../models/SocialPost.model.js')
    const parentPost = await SocialPost.findById(parentPostId)
    if (!parentPost) throw new Error(`Post ${parentPostId} not found`)

    for (const accountId of accountIds) {
      // Create child post for each account
      const childPost = await SocialPost.create({
        title: parentPost.title,
        content: parentPost.content,
        contentHtml: parentPost.contentHtml,
        mediaUrls: parentPost.mediaUrls,
        mediaType: parentPost.mediaType,
        hashtags: parentPost.hashtags,
        mentions: parentPost.mentions,
        accountId,
        parentPostId,
        campaignId: parentPost.campaignId,
        utmSource: parentPost.utmSource,
        utmMedium: parentPost.utmMedium,
        utmCampaign: parentPost.utmCampaign,
        authorId: parentPost.authorId,
        companyId: parentPost.companyId,
        status: 'draft',
      })

      // Publish each child
      await SocialPublisher.publish(childPost.id)
    }
  }

  // ========== Platform Providers ==========

  /**
   * Twitter/X API v2 — POST /2/tweets
   * Requires OAuth 2.0 Bearer Token or OAuth 1.0a User Context
   * Docs: https://developer.twitter.com/en/docs/twitter-api/tweets/manage-tweets/api-reference/post-tweets
   */
  static async publishToTwitter(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    const accessToken = account.accessToken
    if (!accessToken) throw new Error('Twitter access token missing')

    // Build tweet payload
    const tweetPayload: any = { text: post.content }

    // Handle media uploads if present
    if (post.mediaUrls?.length > 0) {
      // Twitter requires media to be uploaded first via media/upload endpoint
      // Then reference media_ids in the tweet
      // For now, we'll handle text-only tweets
      // TODO: Implement media upload via Twitter API v1.1 media/upload
    }

    const response = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(tweetPayload),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(`Twitter API error: ${response.status} - ${JSON.stringify(error)}`)
    }

    const data = await response.json()
    const tweetId = data.data?.id

    return {
      platformPostId: tweetId,
      platformUrl: `https://twitter.com/${account.platformHandle}/status/${tweetId}`,
    }
  }

  /**
   * LinkedIn API — POST /v2/ugcPosts (or /v2/posts for new API)
   * Requires OAuth 2.0 with w_member_social scope
   */
  static async publishToLinkedIn(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    const accessToken = account.accessToken
    if (!accessToken) throw new Error('LinkedIn access token missing')

    const authorUrn = account.accountType === 'page'
      ? `urn:li:organization:${account.platformPageId}`
      : `urn:li:person:${account.platformUserId}`

    const payload = {
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: post.content },
          shareMediaCategory: post.mediaUrls?.length > 0 ? 'IMAGE' : 'NONE',
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    }

    const response = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`LinkedIn API error: ${response.status} - ${error}`)
    }

    const postUrn = response.headers.get('x-restli-id') || ''
    const postId = postUrn.split(':').pop() || ''

    return {
      platformPostId: postUrn,
      platformUrl: `https://www.linkedin.com/feed/update/${postUrn}`,
    }
  }

  /**
   * Facebook Graph API — POST /{page-id}/feed
   * Requires Page Access Token with pages_manage_posts permission
   */
  static async publishToFacebook(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    const accessToken = account.accessToken
    const pageId = account.platformPageId || account.platformUserId
    if (!accessToken || !pageId) throw new Error('Facebook credentials missing')

    const params: any = { message: post.content, access_token: accessToken }

    // Add link if present
    if (post.linkUrl) {
      params.link = post.linkUrl
    }

    const response = await fetch(`https://graph.facebook.com/v19.0/${pageId}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(`Facebook API error: ${response.status} - ${JSON.stringify(error)}`)
    }

    const data = await response.json()

    return {
      platformPostId: data.id,
      platformUrl: `https://www.facebook.com/${data.id}`,
    }
  }

  /**
   * Instagram Graph API — POST /{ig-user-id}/media + /{ig-user-id}/media_publish
   * Requires Instagram Business account + facebook page token
   */
  static async publishToInstagram(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    const accessToken = account.accessToken
    const igUserId = account.platformUserId
    if (!accessToken || !igUserId) throw new Error('Instagram credentials missing')

    // Instagram requires an image URL for posts
    const imageUrl = post.mediaUrls?.[0]?.url
    if (!imageUrl) throw new Error('Instagram requires at least one image')

    // Step 1: Create media container
    const containerResponse = await fetch(`https://graph.facebook.com/v19.0/${igUserId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: imageUrl,
        caption: post.content,
        access_token: accessToken,
      }),
    })

    if (!containerResponse.ok) {
      const error = await containerResponse.json().catch(() => ({}))
      throw new Error(`Instagram container error: ${JSON.stringify(error)}`)
    }

    const container = await containerResponse.json()

    // Step 2: Publish the container
    const publishResponse = await fetch(`https://graph.facebook.com/v19.0/${igUserId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: container.id,
        access_token: accessToken,
      }),
    })

    if (!publishResponse.ok) {
      const error = await publishResponse.json().catch(() => ({}))
      throw new Error(`Instagram publish error: ${JSON.stringify(error)}`)
    }

    const published = await publishResponse.json()

    return {
      platformPostId: published.id,
      platformUrl: `https://www.instagram.com/p/${published.id}`,
    }
  }

  /**
   * TikTok Content Posting API
   * Requires OAuth with video.publish scope
   */
  static async publishToTikTok(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    // TikTok API requires video upload — more complex flow
    // For now, log that it's not yet fully implemented
    logger.warn('TikTok publishing: video upload flow not yet implemented')
    throw new Error('TikTok publishing requires video content — coming soon')
  }

  static async publishToYouTube(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    logger.warn('YouTube publishing not yet implemented')
    throw new Error('YouTube publishing — coming soon')
  }

  static async publishToPinterest(post: any, account: any): Promise<{ platformPostId: string; platformUrl: string }> {
    logger.warn('Pinterest publishing not yet implemented')
    throw new Error('Pinterest publishing — coming soon')
  }
}
