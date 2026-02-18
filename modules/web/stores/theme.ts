import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Direction = 'ltr' | 'rtl'
export type Theme = 'light' | 'dark' | 'system'

interface ThemeState {
  theme: Theme
  direction: Direction
  primaryColor: string // HSL string e.g. "221.2 83.2% 53.3%"
  radius: string // e.g. "0.5rem"
  setTheme: (theme: Theme) => void
  setDirection: (dir: Direction) => void
  setPrimaryColor: (hsl: string) => void
  setRadius: (radius: string) => void
  applyTheme: () => void
}

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      direction: 'ltr',
      primaryColor: '221.2 83.2% 53.3%',
      radius: '0.5rem',

      setTheme: (theme: Theme) => {
        set({ theme })
        get().applyTheme()
      },

      setDirection: (direction: Direction) => {
        set({ direction })
        get().applyTheme()
      },

      setPrimaryColor: (primaryColor: string) => {
        set({ primaryColor })
        get().applyTheme()
      },

      setRadius: (radius: string) => {
        set({ radius })
        get().applyTheme()
      },

      applyTheme: () => {
        const { theme, direction, primaryColor, radius } = get()
        const root = document.documentElement

        // Apply dark/light mode
        const resolvedTheme = theme === 'system' ? getSystemTheme() : theme
        root.classList.remove('light', 'dark')
        root.classList.add(resolvedTheme)

        // Apply direction (RTL/LTR)
        root.dir = direction
        root.setAttribute('dir', direction)

        // Apply custom primary color
        root.style.setProperty('--primary', primaryColor)
        root.style.setProperty('--ring', primaryColor)
        root.style.setProperty('--sidebar-primary', primaryColor)
        root.style.setProperty('--sidebar-ring', primaryColor)

        // Apply radius
        root.style.setProperty('--radius', radius)
      },
    }),
    {
      name: 'tedred-theme',
      onRehydrateStorage: () => {
        return (state: ThemeState | undefined) => {
          if (state) {
            // Apply theme after hydration from localStorage
            setTimeout(() => state.applyTheme(), 0)
          }
        }
      },
    }
  )
)
