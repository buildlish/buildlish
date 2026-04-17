import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface LocaleState {
  locale: string        // e.g. "en_US", "ar_SA"
  direction: 'ltr' | 'rtl'
  languageId?: string   // FK to languages table (user's selected language)
  fontFamily: string    // Google Font family name (e.g. "Inter", "Noto Sans Arabic")
  setLocale: (locale: string, direction?: 'ltr' | 'rtl', languageId?: string, fontFamily?: string) => void
  applyDirection: () => void
}

/** Inject or update a <link> tag for loading a Google Font dynamically */
function loadGoogleFont(fontFamily: string) {
  const linkId = 'dynamic-google-font'
  let link = document.getElementById(linkId) as HTMLLinkElement | null

  if (fontFamily === 'Inter' || !fontFamily) {
    // Inter is always loaded via index.html — remove any dynamic link
    if (link) link.remove()
    document.documentElement.style.setProperty(
      '--font-sans',
      '"Inter", ui-sans-serif, system-ui, sans-serif'
    )
    return
  }

  const encoded = fontFamily.replace(/ /g, '+')
  const href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap`

  if (!link) {
    link = document.createElement('link')
    link.id = linkId
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  }

  if (link.href !== href) {
    link.href = href
  }

  // Set CSS variable: language font first, Inter as fallback
  document.documentElement.style.setProperty(
    '--font-sans',
    `"${fontFamily}", "Inter", ui-sans-serif, system-ui, sans-serif`
  )
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set, get) => ({
      locale: 'en_US',
      direction: 'ltr',
      languageId: undefined,
      fontFamily: 'Inter',

      setLocale: (locale: string, direction: 'ltr' | 'rtl' = 'ltr', languageId?: string, fontFamily?: string) => {
        set({ locale, direction, languageId, fontFamily: fontFamily || 'Inter' })
        // Apply direction and font immediately
        get().applyDirection()
      },

      applyDirection: () => {
        const { direction, fontFamily } = get()
        const root = document.documentElement
        root.dir = direction
        root.setAttribute('dir', direction)
        // Also update <body> for components that check body direction
        document.body.dir = direction
        // Load the appropriate Google Font
        loadGoogleFont(fontFamily)
      },
    }),
    {
      name: 'buildlish-locale',
      onRehydrateStorage: () => {
        return (state: LocaleState | undefined) => {
          if (state) {
            // Apply direction + font after hydration from localStorage
            setTimeout(() => state.applyDirection(), 0)
          }
        }
      },
    }
  )
)
