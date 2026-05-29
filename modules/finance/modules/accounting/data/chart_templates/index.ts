import type { ChartTemplate } from './types'
import { usGaapChart } from './us_gaap'
import { ksaSocpaChart } from './ksa_socpa'
import { uaeChart } from './uae'
import { ifrsChart } from './ifrs'

export * from './types'
export { usGaapChart, ksaSocpaChart, uaeChart, ifrsChart }

/**
 * Registry of all built-in chart templates. Custom templates can be
 * registered at runtime via `registerChartTemplate(template)`.
 */
const registry = new Map<string, ChartTemplate>()
registry.set(usGaapChart.code, usGaapChart)
registry.set(ksaSocpaChart.code, ksaSocpaChart)
registry.set(uaeChart.code, uaeChart)
registry.set(ifrsChart.code, ifrsChart)

export function registerChartTemplate(t: ChartTemplate): void {
  registry.set(t.code, t)
}

export function getChartTemplate(code: string): ChartTemplate | undefined {
  return registry.get(code)
}

export function listChartTemplates(): ChartTemplate[] {
  return Array.from(registry.values())
}

/**
 * Pick the best default template for a country / currency.
 *   1. exact country match
 *   2. currency match (e.g. EUR-zone falls to IFRS)
 *   3. IFRS generic
 */
export function suggestChartTemplate(country?: string, currency?: string): ChartTemplate {
  if (country) {
    const byCountry = listChartTemplates().find((t) => t.country === country.toUpperCase())
    if (byCountry) return byCountry
  }
  if (currency) {
    const byCurrency = listChartTemplates().find((t) => t.currency === currency.toUpperCase())
    if (byCurrency) return byCurrency
  }
  return ifrsChart
}
