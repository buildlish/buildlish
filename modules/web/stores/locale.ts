import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface LocaleState {
  locale: string        // e.g. "en_US", "ar_SA"
  direction: 'ltr' | 'rtl'
  languageId?: string   // FK to languages table (user's selected language)
  setLocale: (locale: string, direction?: 'ltr' | 'rtl', languageId?: string) => void
  applyDirection: () => void
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set, get) => ({
      locale: 'en_US',
      direction: 'ltr',
      languageId: undefined,

      setLocale: (locale: string, direction: 'ltr' | 'rtl' = 'ltr', languageId?: string) => {
        set({ locale, direction, languageId })
        // Apply direction to document immediately
        get().applyDirection()
      },

      applyDirection: () => {
        const { direction } = get()
        const root = document.documentElement
        root.dir = direction
        root.setAttribute('dir', direction)
        // Also update <body> for components that check body direction
        document.body.dir = direction
      },
    }),
    {
      name: 'tedred-locale',
      onRehydrateStorage: () => {
        return (state: LocaleState | undefined) => {
          if (state) {
            // Apply direction after hydration from localStorage
            setTimeout(() => state.applyDirection(), 0)
          }
        }
      },
    }
  )
)
