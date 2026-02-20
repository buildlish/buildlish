import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { I18nManager } from 'react-native'

interface LocaleState {
  locale: string
  direction: 'ltr' | 'rtl'
  languageId?: string
  setLocale: (locale: string, direction?: 'ltr' | 'rtl', languageId?: string) => void
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set) => ({
      locale: 'en_US',
      direction: 'ltr',
      languageId: undefined,

      setLocale: (locale: string, direction: 'ltr' | 'rtl' = 'ltr', languageId?: string) => {
        set({ locale, direction, languageId })
        // Apply RTL/LTR to React Native
        const isRTL = direction === 'rtl'
        if (I18nManager.isRTL !== isRTL) {
          I18nManager.allowRTL(isRTL)
          I18nManager.forceRTL(isRTL)
          // Note: RTL changes require an app restart in React Native
        }
      },
    }),
    {
      name: 'tedred-locale',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
