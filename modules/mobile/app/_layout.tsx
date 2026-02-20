import { useEffect } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useAuthStore } from '../stores/auth'
import { useThemeStore } from '../stores/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const restoreSession = useAuthStore((s) => s.restoreSession)
  const isLoading = useAuthStore((s) => s.isLoading)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme)

  useEffect(() => {
    restoreSession().finally(() => {
      SplashScreen.hideAsync()
    })
  }, [])

  if (isLoading) return null

  return (
    <SafeAreaProvider>
      <StatusBar style={resolvedTheme() === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <Stack.Screen name="(app)" />
        ) : (
          <Stack.Screen name="(auth)" />
        )}
      </Stack>
    </SafeAreaProvider>
  )
}
