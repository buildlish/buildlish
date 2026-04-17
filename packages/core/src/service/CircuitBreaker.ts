import { logger } from '../logger'

/**
 * Circuit Breaker per service — prevents cascading failures.
 *
 * States:
 *   CLOSED   → requests pass through normally
 *   OPEN     → requests immediately fail (503) without hitting the service
 *   HALF_OPEN → one probe request allowed; success → CLOSED, failure → OPEN
 *
 * Thresholds:
 *   - Opens after `failureThreshold` consecutive failures
 *   - Stays open for `resetTimeoutMs` before moving to HALF_OPEN
 *   - Records response times for adaptive timeout
 */

type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN'

interface CircuitStats {
  state: CircuitState
  failures: number
  successes: number
  lastFailureTime: number
  lastSuccessTime: number
  totalRequests: number
  avgResponseMs: number
}

interface CircuitBreakerOptions {
  failureThreshold?: number   // consecutive failures before opening (default: 5)
  resetTimeoutMs?: number     // ms to stay OPEN before probing (default: 30s)
  halfOpenMaxProbes?: number  // concurrent probes in HALF_OPEN (default: 1)
}

const DEFAULT_OPTIONS: Required<CircuitBreakerOptions> = {
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
  halfOpenMaxProbes: 1,
}

export class CircuitBreaker {
  private static circuits = new Map<string, CircuitStats>()
  private static options: Required<CircuitBreakerOptions> = DEFAULT_OPTIONS
  private static halfOpenProbes = new Map<string, number>()

  static configure(opts: CircuitBreakerOptions): void {
    this.options = { ...DEFAULT_OPTIONS, ...opts }
  }

  /** Check if a request to this service should be allowed. */
  static canRequest(serviceCode: string): boolean {
    const stats = this.getStats(serviceCode)

    switch (stats.state) {
      case 'CLOSED':
        return true

      case 'OPEN': {
        const elapsed = Date.now() - stats.lastFailureTime
        if (elapsed >= this.options.resetTimeoutMs) {
          // Transition to HALF_OPEN
          stats.state = 'HALF_OPEN'
          this.halfOpenProbes.set(serviceCode, 0)
          logger.info(`Circuit HALF_OPEN for service "${serviceCode}" — allowing probe`)
          return true
        }
        return false
      }

      case 'HALF_OPEN': {
        const probes = this.halfOpenProbes.get(serviceCode) || 0
        if (probes < this.options.halfOpenMaxProbes) {
          this.halfOpenProbes.set(serviceCode, probes + 1)
          return true
        }
        return false
      }
    }
  }

  /** Record a successful response from the service. */
  static recordSuccess(serviceCode: string, responseMs: number): void {
    const stats = this.getStats(serviceCode)

    stats.successes++
    stats.totalRequests++
    stats.lastSuccessTime = Date.now()

    // Exponential moving average for response time
    stats.avgResponseMs = stats.avgResponseMs === 0
      ? responseMs
      : stats.avgResponseMs * 0.8 + responseMs * 0.2

    if (stats.state === 'HALF_OPEN') {
      // Probe succeeded → close the circuit
      stats.state = 'CLOSED'
      stats.failures = 0
      this.halfOpenProbes.delete(serviceCode)
      logger.info(`Circuit CLOSED for service "${serviceCode}" — recovered`)
    } else {
      // Reset consecutive failure count on success
      stats.failures = 0
    }
  }

  /** Record a failed response from the service. */
  static recordFailure(serviceCode: string): void {
    const stats = this.getStats(serviceCode)

    stats.failures++
    stats.totalRequests++
    stats.lastFailureTime = Date.now()

    if (stats.state === 'HALF_OPEN') {
      // Probe failed → back to OPEN
      stats.state = 'OPEN'
      this.halfOpenProbes.delete(serviceCode)
      logger.warn(`Circuit OPEN for service "${serviceCode}" — probe failed`)
    } else if (stats.failures >= this.options.failureThreshold) {
      stats.state = 'OPEN'
      logger.warn(`Circuit OPEN for service "${serviceCode}" — ${stats.failures} consecutive failures`)
    }
  }

  /** Get stats for a service (creates default entry if missing). */
  static getStats(serviceCode: string): CircuitStats {
    let stats = this.circuits.get(serviceCode)
    if (!stats) {
      stats = {
        state: 'CLOSED',
        failures: 0,
        successes: 0,
        lastFailureTime: 0,
        lastSuccessTime: 0,
        totalRequests: 0,
        avgResponseMs: 0,
      }
      this.circuits.set(serviceCode, stats)
    }
    return stats
  }

  /** Get summary of all circuits for dashboard/monitoring. */
  static getAllStats(): Record<string, CircuitStats & { serviceCode: string }> {
    const result: Record<string, CircuitStats & { serviceCode: string }> = {}
    for (const [code, stats] of this.circuits.entries()) {
      result[code] = { ...stats, serviceCode: code }
    }
    return result
  }

  static reset(serviceCode?: string): void {
    if (serviceCode) {
      this.circuits.delete(serviceCode)
      this.halfOpenProbes.delete(serviceCode)
    } else {
      this.circuits.clear()
      this.halfOpenProbes.clear()
    }
  }
}
