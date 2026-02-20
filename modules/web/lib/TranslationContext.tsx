import React, { createContext, useContext } from 'react'
import { useTranslation } from './i18n'

/**
 * Translation Context — Provides `t()` and `locale` to the entire component tree.
 *
 * Wrap your app root with <TranslationProvider>, then in any component:
 *   import { useT } from '@/lib/TranslationContext'
 *   const { t, locale } = useT()
 *
 * This avoids importing useTranslation from @/lib/i18n in every file.
 * The old useTranslation() hook still works for components that already use it.
 */

type TFn = (key: string, params?: Record<string, string | number>) => string

interface TranslationContextValue {
  t: TFn
  locale: string
}

const TranslationCtx = createContext<TranslationContextValue | null>(null)

export function TranslationProvider({ children }: { children: React.ReactNode }) {
  const value = useTranslation()
  return <TranslationCtx.Provider value={value}>{children}</TranslationCtx.Provider>
}

export function useT(): TranslationContextValue {
  const ctx = useContext(TranslationCtx)
  if (!ctx) {
    throw new Error('useT() must be used within <TranslationProvider>')
  }
  return ctx
}
