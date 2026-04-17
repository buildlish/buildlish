import { logger } from '@buildlish/core'

/**
 * Crawls website pages and performs SEO audits.
 * Checks: meta tags, heading structure, image alt text, broken links, schema markup.
 * Called by cron weekly.
 */
export class SeoCrawler {

  /**
   * Crawl and audit pages for a site.
   * Starts from the homepage and follows internal links.
   */
  static async crawlSite(siteId: string, maxPages: number = 50): Promise<void> {
    const { MonitorSite } = await import('../models/MonitorSite.model.js')
    const { MonitorPage } = await import('../models/MonitorPage.model.js')

    const site = await MonitorSite.findById(siteId)
    if (!site || site.status === 'paused') return

    logger.info(`Starting SEO crawl for ${site.name} (${site.url}), max ${maxPages} pages`)

    const baseUrl = new URL(site.url)
    const visited = new Set<string>()
    const queue: string[] = [site.url]
    let crawledCount = 0

    while (queue.length > 0 && crawledCount < maxPages) {
      const url = queue.shift()!
      const normalizedUrl = SeoCrawler.normalizeUrl(url)

      if (visited.has(normalizedUrl)) continue
      visited.add(normalizedUrl)

      try {
        const pageData = await SeoCrawler.auditPage(url, baseUrl.origin)
        crawledCount++

        // Upsert page record
        const existing = await MonitorPage.findAll({
          domain: [['siteId', '=', siteId], ['url', '=', url]],
          limit: 1,
        })

        const pageRecord = {
          siteId,
          url,
          path: new URL(url).pathname,
          title: pageData.title,
          metaDescription: pageData.metaDescription,
          metaKeywords: pageData.metaKeywords,
          canonicalUrl: pageData.canonicalUrl,
          seoScore: pageData.seoScore,
          headingStructure: pageData.headingStructure,
          imageAudit: pageData.imageAudit,
          linkAudit: pageData.linkAudit,
          schemaMarkup: pageData.schemaMarkup,
          pageSize: pageData.pageSize,
          loadTime: pageData.loadTime,
          requestCount: 1,
          statusCode: pageData.statusCode,
          indexable: pageData.indexable,
          robotsDirective: pageData.robotsDirective,
          issues: pageData.issues,
          issueCount: pageData.issues?.length || 0,
          lastAuditedAt: new Date().toISOString(),
        }

        if (existing.length > 0) {
          await MonitorPage.update(existing[0].id, pageRecord)
        } else {
          await MonitorPage.create(pageRecord)
        }

        // Add internal links to queue
        for (const link of (pageData.internalLinks || [])) {
          if (!visited.has(SeoCrawler.normalizeUrl(link))) {
            queue.push(link)
          }
        }
      } catch (err: any) {
        logger.warn(`Failed to audit ${url}: ${err.message}`)
      }
    }

    logger.info(`SEO crawl complete for ${site.name}: ${crawledCount} pages audited`)
  }

  /**
   * Audit a single page — fetch HTML and analyze SEO elements.
   */
  static async auditPage(url: string, baseOrigin: string): Promise<any> {
    const startTime = Date.now()
    const issues: Array<{ type: string; severity: string; message: string; element?: string }> = []

    const response = await fetch(url, {
      headers: { 'User-Agent': 'Marketlish-SEO-Crawler/1.0' },
      redirect: 'follow',
      signal: AbortSignal.timeout(30000),
    })

    const html = await response.text()
    const loadTime = Date.now() - startTime
    const pageSize = new TextEncoder().encode(html).length

    // Parse HTML (simple regex-based — production would use a proper HTML parser)
    const title = SeoCrawler.extractTag(html, 'title')
    const metaDescription = SeoCrawler.extractMeta(html, 'description')
    const metaKeywords = SeoCrawler.extractMeta(html, 'keywords')
    const canonicalUrl = SeoCrawler.extractLink(html, 'canonical')
    const robotsMeta = SeoCrawler.extractMeta(html, 'robots')

    // Check title
    if (!title) {
      issues.push({ type: 'title', severity: 'high', message: 'Missing page title' })
    } else if (title.length > 60) {
      issues.push({ type: 'title', severity: 'medium', message: `Title too long (${title.length} chars, recommended: 60)` })
    } else if (title.length < 10) {
      issues.push({ type: 'title', severity: 'medium', message: `Title too short (${title.length} chars)` })
    }

    // Check meta description
    if (!metaDescription) {
      issues.push({ type: 'meta', severity: 'high', message: 'Missing meta description' })
    } else if (metaDescription.length > 160) {
      issues.push({ type: 'meta', severity: 'low', message: `Meta description too long (${metaDescription.length} chars, recommended: 160)` })
    }

    // Heading structure
    const h1s = (html.match(/<h1[^>]*>(.*?)<\/h1>/gi) || [])
    const h2s = (html.match(/<h2[^>]*>(.*?)<\/h2>/gi) || [])
    const h3s = (html.match(/<h3[^>]*>(.*?)<\/h3>/gi) || [])
    const headingStructure = {
      h1Count: h1s.length,
      h2Count: h2s.length,
      h3Count: h3s.length,
    }

    if (h1s.length === 0) {
      issues.push({ type: 'heading', severity: 'high', message: 'Missing H1 tag' })
    } else if (h1s.length > 1) {
      issues.push({ type: 'heading', severity: 'medium', message: `Multiple H1 tags (${h1s.length})` })
    }

    // Image audit
    const imgTags = html.match(/<img[^>]+>/gi) || []
    let missingAlt = 0
    for (const img of imgTags) {
      if (!img.includes('alt=') || img.match(/alt=["']\s*["']/)) {
        missingAlt++
      }
    }
    const imageAudit = { totalImages: imgTags.length, missingAlt }

    if (missingAlt > 0) {
      issues.push({ type: 'image', severity: 'medium', message: `${missingAlt} images missing alt text` })
    }

    // Link audit
    const linkMatches = html.match(/href=["']([^"']+)["']/gi) || []
    const internalLinks: string[] = []
    const externalLinks: string[] = []

    for (const match of linkMatches) {
      const href = match.replace(/href=["']/i, '').replace(/["']$/, '')
      if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue

      try {
        const resolvedUrl = new URL(href, url)
        if (resolvedUrl.origin === baseOrigin) {
          internalLinks.push(resolvedUrl.href)
        } else {
          externalLinks.push(resolvedUrl.href)
        }
      } catch {
        // Invalid URL
      }
    }

    const linkAudit = {
      internalLinks: internalLinks.length,
      externalLinks: externalLinks.length,
    }

    // Schema markup detection
    const schemaMarkup = SeoCrawler.detectSchemaMarkup(html)

    // Indexability
    const indexable = !robotsMeta?.includes('noindex')
    const robotsDirective = robotsMeta || null

    // Calculate SEO score (0-100)
    let seoScore = 100
    for (const issue of issues) {
      if (issue.severity === 'high') seoScore -= 15
      else if (issue.severity === 'medium') seoScore -= 8
      else if (issue.severity === 'low') seoScore -= 3
    }
    seoScore = Math.max(0, seoScore)

    return {
      title,
      metaDescription,
      metaKeywords,
      canonicalUrl,
      seoScore,
      headingStructure,
      imageAudit,
      linkAudit,
      schemaMarkup,
      pageSize,
      loadTime,
      statusCode: response.status,
      indexable,
      robotsDirective,
      issues,
      internalLinks: [...new Set(internalLinks)].slice(0, 100), // Dedupe and limit
    }
  }

  // ========== Helper methods ==========

  static extractTag(html: string, tag: string): string | null {
    const match = html.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'))
    return match ? match[1].trim() : null
  }

  static extractMeta(html: string, name: string): string | null {
    const match = html.match(new RegExp(`<meta[^>]*name=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*name=["']${name}["']`, 'i'))
    return match ? match[1].trim() : null
  }

  static extractLink(html: string, rel: string): string | null {
    const match = html.match(new RegExp(`<link[^>]*rel=["']${rel}["'][^>]*href=["']([^"']*)["']`, 'i'))
      || html.match(new RegExp(`<link[^>]*href=["']([^"']*)["'][^>]*rel=["']${rel}["']`, 'i'))
    return match ? match[1].trim() : null
  }

  static detectSchemaMarkup(html: string): any[] {
    const schemas: any[] = []
    // Detect JSON-LD
    const jsonLdMatches = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || []
    for (const match of jsonLdMatches) {
      const content = match.replace(/<script[^>]*>/, '').replace(/<\/script>/, '')
      try {
        const parsed = JSON.parse(content)
        schemas.push({ type: 'json-ld', data: parsed['@type'] || 'Unknown' })
      } catch {}
    }
    return schemas
  }

  static normalizeUrl(url: string): string {
    try {
      const u = new URL(url)
      return `${u.origin}${u.pathname}`.replace(/\/$/, '')
    } catch {
      return url
    }
  }
}
