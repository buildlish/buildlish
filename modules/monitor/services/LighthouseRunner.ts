import { logger } from '@buildlish/core'

/**
 * Runs Lighthouse performance/SEO audits on monitored sites.
 * Called by cron weekly.
 *
 * Uses either:
 * 1. Google PageSpeed Insights API (free, no Chrome needed)
 * 2. Lighthouse CLI (requires Chrome/Puppeteer — for self-hosted)
 */
export class LighthouseRunner {

  /**
   * Run Lighthouse audit via Google PageSpeed Insights API.
   * Free tier: ~25,000 queries/day with API key.
   */
  static async runAudit(siteId: string): Promise<void> {
    const { MonitorSite } = await import('../models/MonitorSite.model.js')

    const site = await MonitorSite.findById(siteId)
    if (!site || site.status === 'paused') return

    logger.info(`Running Lighthouse audit for ${site.name} (${site.url})`)

    try {
      const apiKey = process.env.GOOGLE_PAGESPEED_API_KEY
      const categories = 'performance,seo,accessibility,best-practices'
      const strategy = 'mobile' // or 'desktop'

      let apiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(site.url)}&category=${categories}&strategy=${strategy}`
      if (apiKey) {
        apiUrl += `&key=${apiKey}`
      }

      const response = await fetch(apiUrl, { signal: AbortSignal.timeout(120000) })

      if (!response.ok) {
        throw new Error(`PageSpeed API error: ${response.status}`)
      }

      const data = await response.json()
      const categories_result = data.lighthouseResult?.categories || {}

      // Extract scores (0-1 → 0-100)
      const performance = Math.round((categories_result.performance?.score || 0) * 100)
      const seo = Math.round((categories_result.seo?.score || 0) * 100)
      const accessibility = Math.round((categories_result.accessibility?.score || 0) * 100)
      const bestPractices = Math.round((categories_result['best-practices']?.score || 0) * 100)

      // Extract Core Web Vitals from lab data
      const audits = data.lighthouseResult?.audits || {}
      const lcp = audits['largest-contentful-paint']?.numericValue // ms
      const fid = audits['max-potential-fid']?.numericValue // ms
      const cls = audits['cumulative-layout-shift']?.numericValue
      const ttfb = audits['server-response-time']?.numericValue // ms
      const inp = audits['interaction-to-next-paint']?.numericValue // ms

      await MonitorSite.update(siteId, {
        lighthousePerformance: performance,
        lighthouseSeo: seo,
        lighthouseAccessibility: accessibility,
        lighthouseBestPractices: bestPractices,
        lighthouseLastRunAt: new Date().toISOString(),
        lcp: lcp ? Math.round(lcp * 100) / 100 : site.lcp,
        fid: fid ? Math.round(fid * 100) / 100 : site.fid,
        cls: cls ? Math.round(cls * 10000) / 10000 : site.cls,
        ttfb: ttfb ? Math.round(ttfb * 100) / 100 : site.ttfb,
        inp: inp ? Math.round(inp * 100) / 100 : site.inp,
      })

      logger.info(`Lighthouse audit complete for ${site.name}: P=${performance} SEO=${seo} A11y=${accessibility} BP=${bestPractices}`)
    } catch (err: any) {
      logger.error(`Lighthouse audit failed for ${site.name}: ${err.message}`)
    }
  }

  /**
   * Run Lighthouse audits for all active sites.
   * Called by cron weekly.
   */
  static async runAllAudits(): Promise<void> {
    const { MonitorSite } = await import('../models/MonitorSite.model.js')

    const sites = await MonitorSite.findAll({
      domain: [['status', '!=', 'paused']],
    })

    logger.info(`Running Lighthouse audits for ${sites.length} sites`)

    for (const site of sites) {
      try {
        await LighthouseRunner.runAudit(site.id)
        // Rate limit: wait 2 seconds between audits
        await new Promise(resolve => setTimeout(resolve, 2000))
      } catch (err: any) {
        logger.error(`Audit error for ${site.name}: ${err.message}`)
      }
    }
  }
}
