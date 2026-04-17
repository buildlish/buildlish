import { logger } from '@buildlish/core'

/**
 * Performs HTTP health checks on monitored websites.
 * Records results in monitor_checks and manages incidents.
 *
 * Flow:
 * 1. Cron fires every minute
 * 2. UptimeChecker.checkSite() called for each site due for a check
 * 3. Makes HTTP request, records timing (DNS, TCP, TLS, TTFB)
 * 4. Creates MonitorCheck record
 * 5. Updates MonitorSite status
 * 6. If site goes down: creates MonitorIncident, sends alert
 * 7. If site comes back up: resolves incident
 */
export class UptimeChecker {

  /**
   * Check a single site's uptime.
   */
  static async checkSite(siteId: string): Promise<void> {
    const { MonitorSite } = await import('../models/MonitorSite.model.js')
    const { MonitorCheck } = await import('../models/MonitorCheck.model.js')
    const { MonitorIncident } = await import('../models/MonitorIncident.model.js')

    const site = await MonitorSite.findById(siteId)
    if (!site || site.status === 'paused') return

    const startTime = Date.now()
    let checkResult: any = {
      siteId,
      status: 'up',
      statusCode: null,
      responseTime: null,
      dnsTime: null,
      tcpTime: null,
      tlsTime: null,
      ttfb: null,
      downloadTime: null,
      errorMessage: null,
      sslValid: null,
      sslExpiresAt: null,
      checkedAt: new Date().toISOString(),
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), site.timeout || 30000)

      const response = await fetch(site.url, {
        method: 'GET',
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'Marketlish-Monitor/1.0',
        },
      })

      clearTimeout(timeoutId)

      const endTime = Date.now()
      checkResult.responseTime = endTime - startTime
      checkResult.statusCode = response.status
      checkResult.ttfb = endTime - startTime // Simplified — real impl would use Performance API
      checkResult.status = response.ok ? 'up' : 'down'

      // Capture response headers
      const headers: Record<string, string> = {}
      response.headers.forEach((value, key) => { headers[key] = value })
      checkResult.headers = headers

    } catch (err: any) {
      const endTime = Date.now()
      checkResult.responseTime = endTime - startTime

      if (err.name === 'AbortError') {
        checkResult.status = 'timeout'
        checkResult.errorMessage = `Request timed out after ${site.timeout || 30000}ms`
      } else {
        checkResult.status = 'error'
        checkResult.errorMessage = err.message
      }
    }

    // Save check result
    await MonitorCheck.create(checkResult)

    // Update site status
    const previousStatus = site.status
    const newStatus = checkResult.status === 'up' ? 'up' : 'down'

    await MonitorSite.update(siteId, {
      status: newStatus,
      lastCheckedAt: checkResult.checkedAt,
      lastResponseTime: checkResult.responseTime,
      lastStatusCode: checkResult.statusCode,
      lastError: checkResult.errorMessage,
    })

    // Handle incident management
    if (previousStatus === 'up' && newStatus === 'down') {
      // Site went down — create incident
      await MonitorIncident.create({
        siteId,
        title: `${site.name} is down`,
        status: 'investigating',
        severity: 'major',
        startedAt: checkResult.checkedAt,
        cause: checkResult.errorMessage || `HTTP ${checkResult.statusCode}`,
      })

      // Send alert if enabled
      if (site.alertEnabled) {
        await UptimeChecker.sendAlert(site, 'down', checkResult)
      }

      logger.warn(`Site DOWN: ${site.name} (${site.url}) - ${checkResult.errorMessage || checkResult.statusCode}`)
    } else if (previousStatus === 'down' && newStatus === 'up') {
      // Site came back up — resolve open incidents
      const openIncidents = await MonitorIncident.findAll({
        domain: [['siteId', '=', siteId], ['status', '!=', 'resolved']],
      })

      for (const incident of openIncidents) {
        const duration = Math.round(
          (new Date(checkResult.checkedAt).getTime() - new Date(incident.startedAt).getTime()) / 1000
        )
        await MonitorIncident.update(incident.id, {
          status: 'resolved',
          resolvedAt: checkResult.checkedAt,
          duration,
        })
      }

      if (site.alertEnabled) {
        await UptimeChecker.sendAlert(site, 'up', checkResult)
      }

      logger.info(`Site UP: ${site.name} (${site.url}) - recovered`)
    }
  }

  /**
   * Check all sites that are due for a check.
   * Called by cron every minute.
   */
  static async checkAllDueSites(): Promise<void> {
    const { MonitorSite } = await import('../models/MonitorSite.model.js')

    const sites = await MonitorSite.findAll({
      domain: [['status', '!=', 'paused']],
    })

    const now = Date.now()

    for (const site of sites) {
      // Check if enough time has passed since last check
      const lastCheck = site.lastCheckedAt ? new Date(site.lastCheckedAt).getTime() : 0
      const interval = (site.checkInterval || 300) * 1000 // seconds to ms

      if (now - lastCheck >= interval) {
        try {
          await UptimeChecker.checkSite(site.id)
        } catch (err: any) {
          logger.error(`Error checking site ${site.name}: ${err.message}`)
        }
      }
    }
  }

  /**
   * Check SSL certificate for a site.
   * Called by cron daily.
   */
  static async checkSSL(siteId: string): Promise<void> {
    const { MonitorSite } = await import('../models/MonitorSite.model.js')

    const site = await MonitorSite.findById(siteId)
    if (!site || !site.sslEnabled) return

    try {
      // Use https module to get SSL cert info
      const https = await import('https')
      const url = new URL(site.url)

      const cert = await new Promise<any>((resolve, reject) => {
        const req = https.request({
          hostname: url.hostname,
          port: 443,
          method: 'GET',
          rejectUnauthorized: false,
        }, (res) => {
          const cert = (res.socket as any).getPeerCertificate()
          resolve(cert)
        })
        req.on('error', reject)
        req.setTimeout(10000, () => { req.destroy(); reject(new Error('SSL check timeout')) })
        req.end()
      })

      if (cert && cert.valid_to) {
        const expiresAt = new Date(cert.valid_to).toISOString()
        const daysUntilExpiry = Math.round(
          (new Date(cert.valid_to).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
        )

        await MonitorSite.update(siteId, {
          sslExpiresAt: expiresAt,
          sslIssuer: cert.issuer?.O || cert.issuer?.CN || 'Unknown',
          sslDaysUntilExpiry: daysUntilExpiry,
        })

        // Alert if SSL expiring within threshold
        const threshold = site.alertThresholds?.sslDaysWarning || 30
        if (daysUntilExpiry <= threshold && site.alertEnabled) {
          await UptimeChecker.sendAlert(site, 'ssl_expiring', { daysUntilExpiry, expiresAt })
        }
      }
    } catch (err: any) {
      logger.error(`SSL check failed for ${site.name}: ${err.message}`)
    }
  }

  /**
   * Send alert via notification system.
   */
  static async sendAlert(site: any, type: 'down' | 'up' | 'ssl_expiring', data: any): Promise<void> {
    try {
      const { NotifyService } = await import('../../notify/src/NotifyService.js')

      const templates: Record<string, string> = {
        down: 'monitor_site_down',
        up: 'monitor_site_up',
        ssl_expiring: 'monitor_ssl_expiring',
      }

      // Send to alert emails
      if (site.alertEmails?.length > 0) {
        // Use EmailSender directly for external emails
        const { EmailSender } = await import('../../notify/src/EmailSender.js')
        for (const email of site.alertEmails) {
          await EmailSender.send({
            to: email,
            subject: type === 'down'
              ? `[ALERT] ${site.name} is DOWN`
              : type === 'up'
              ? `[RESOLVED] ${site.name} is back UP`
              : `[WARNING] SSL certificate for ${site.name} expires in ${data.daysUntilExpiry} days`,
            html: `<p>Site: ${site.name}<br>URL: ${site.url}<br>Status: ${type}<br>${data.errorMessage || ''}</p>`,
          })
        }
      }

      // Also send in-app notification to site owner
      if (site.ownerId) {
        await NotifyService.send({
          template: templates[type],
          recipients: [site.ownerId],
          context: {
            site_name: site.name,
            site_url: site.url,
            status: type,
            error: data.errorMessage || '',
          },
          channels: site.alertChannels || ['in_app', 'email'],
        }).catch(() => {}) // Don't fail if notify not available
      }
    } catch (err: any) {
      logger.warn(`Alert sending failed: ${err.message}`)
    }
  }
}
