import React, { createContext, useContext, useEffect } from 'react'
import { I18nProvider } from '@lingui/react'
import { useTranslation } from './i18n'
import { activateLocale, linguiI18n } from './lingui-bootstrap'

/**
 * Translation Context — Provides `t()` and `locale` to the entire component tree.
 *
 * Wrap your app root with <TranslationProvider>, then in any component:
 *   import { useT } from '@/lib/TranslationContext'
 *   const { t, locale } = useT()
 *
 * During the Lingui migration this component does two jobs:
 *   1. Exposes the legacy `t(key, params)` API for every existing
 *      call site (zero changes required).
 *   2. Wraps the subtree in Lingui's `<I18nProvider>` so new code
 *      using `<Trans>` / `t` macros renders correctly.
 *
 * Locale changes route through both backends — Lingui's `i18n.activate`
 * triggers re-renders for `<Trans>`, the legacy hook re-renders for
 * `t(...)` calls.
 */

type TFn = (key: string, params?: Record<string, string | number>) => string

interface TranslationContextValue {
  t: TFn
  locale: string
}

const TranslationCtx = createContext<TranslationContextValue | null>(null)

export function TranslationProvider({ children }: { children: React.ReactNode }) {
  const value = useTranslation()

  // Mirror the active locale into Lingui every time it changes. Cheap
  // (one map lookup + a re-render trigger) so doing it as an effect
  // keeps the provider declarative.
  useEffect(() => {
    activateLocale(value.locale || 'en_US')
  }, [value.locale])

  return (
    <I18nProvider i18n={linguiI18n}>
      <TranslationCtx.Provider value={value}>{children}</TranslationCtx.Provider>
    </I18nProvider>
  )
}

export function useT(): TranslationContextValue {
  const ctx = useContext(TranslationCtx)
  if (!ctx) {
    throw new Error('useT() must be used within <TranslationProvider>')
  }
  return ctx
}
