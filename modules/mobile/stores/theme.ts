import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Appearance } from 'react-native'

export type Theme = 'light' | 'dark' | 'system'

interface ThemeState {
  theme: Theme
  primaryColor: string
  radius: string
  setTheme: (theme: Theme) => void
  setPrimaryColor: (hsl: string) => void
  setRadius: (radius: string) => void
  resolvedTheme: () => 'light' | 'dark'
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      primaryColor: '221.2 83.2% 53.3%',
      radius: '0.5rem',

      setTheme: (theme: Theme) => {
        set({ theme })
        // NativeWind reads the colorScheme from the context provider
        // The root layout applies this via useColorScheme
      },

      setPrimaryColor: (primaryColor: string) => {
        set({ primaryColor })
      },

      setRadius: (radius: string) => {
        set({ radius })
      },

      resolvedTheme: () => {
        const { theme } = get()
        if (theme === 'system') {
          return Appearance.getColorScheme() || 'light'
        }
        return theme
      },
    }),
    {
      name: 'tedred-theme',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
