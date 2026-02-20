import { useLocaleStore } from '../stores/locale'

type TranslationMap = Record<string, string>
const translations: Record<string, TranslationMap> = {}

function register(locale: string, map: TranslationMap) {
  if (!translations[locale]) translations[locale] = {}
  Object.assign(translations[locale], map)
}

// Explicit imports from sibling module i18n files (Metro resolves via watchFolders)
// Base module
import baseEn from '../../base/i18n/en_US'
import baseAr from '../../base/i18n/ar_SA'
register('en_US', baseEn)
register('ar_SA', baseAr)

// CRM
import crmEn from '../../crm/i18n/en_US'
import crmAr from '../../crm/i18n/ar_SA'
register('en_US', crmEn)
register('ar_SA', crmAr)

// Sales
import salesEn from '../../sales/i18n/en_US'
import salesAr from '../../sales/i18n/ar_SA'
register('en_US', salesEn)
register('ar_SA', salesAr)

// HR
import hrEn from '../../hr/i18n/en_US'
import hrAr from '../../hr/i18n/ar_SA'
register('en_US', hrEn)
register('ar_SA', hrAr)

// Mail
import mailEn from '../../mail/i18n/en_US'
import mailAr from '../../mail/i18n/ar_SA'
register('en_US', mailEn)
register('ar_SA', mailAr)

// Inventory
import inventoryEn from '../../inventory/i18n/en_US'
import inventoryAr from '../../inventory/i18n/ar_SA'
register('en_US', inventoryEn)
register('ar_SA', inventoryAr)

// Purchase
import purchaseEn from '../../purchase/i18n/en_US'
import purchaseAr from '../../purchase/i18n/ar_SA'
register('en_US', purchaseEn)
register('ar_SA', purchaseAr)

// Accounting
import accountingEn from '../../accounting/i18n/en_US'
import accountingAr from '../../accounting/i18n/ar_SA'
register('en_US', accountingEn)
register('ar_SA', accountingAr)

// Project
import projectEn from '../../project/i18n/en_US'
import projectAr from '../../project/i18n/ar_SA'
register('en_US', projectEn)
register('ar_SA', projectAr)

// Helpdesk
import helpdeskEn from '../../helpdesk/i18n/en_US'
import helpdeskAr from '../../helpdesk/i18n/ar_SA'
register('en_US', helpdeskEn)
register('ar_SA', helpdeskAr)

// Notification
import notificationEn from '../../notification/i18n/en_US'
import notificationAr from '../../notification/i18n/ar_SA'
register('en_US', notificationEn)
register('ar_SA', notificationAr)

// Documents
import documentsEn from '../../documents/i18n/en_US'
import documentsAr from '../../documents/i18n/ar_SA'
register('en_US', documentsEn)
register('ar_SA', documentsAr)

// Expenses
import expensesEn from '../../expenses/i18n/en_US'
import expensesAr from '../../expenses/i18n/ar_SA'
register('en_US', expensesEn)
register('ar_SA', expensesAr)

// Manufacturing
import manufacturingEn from '../../manufacturing/i18n/en_US'
import manufacturingAr from '../../manufacturing/i18n/ar_SA'
register('en_US', manufacturingEn)
register('ar_SA', manufacturingAr)

// Mobile-specific strings
import mobileEn from '../i18n/en_US'
import mobileAr from '../i18n/ar_SA'
register('en_US', mobileEn)
register('ar_SA', mobileAr)

export function translate(key: string, locale?: string): string {
  const currentLocale = locale || useLocaleStore.getState().locale || 'en_US'
  const value = translations[currentLocale]?.[key]
  if (value) return value
  if (currentLocale !== 'en_US') {
    const fallback = translations['en_US']?.[key]
    if (fallback) return fallback
  }
  const lastDot = key.lastIndexOf('.')
  return lastDot >= 0 ? key.substring(lastDot + 1) : key
}

export function useTranslation() {
  const locale = useLocaleStore((s) => s.locale)
  const t = (key: string, params?: Record<string, string | number>): string => {
    let text = translate(key, locale)
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
      }
    }
    return text
  }
  return { t, locale }
}
