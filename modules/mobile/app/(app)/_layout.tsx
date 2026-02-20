import { Stack } from 'expo-router'

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="(tabs)"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="apps/[code]"
        options={{ headerShown: true, headerBackTitle: 'Back' }}
      />
      <Stack.Screen
        name="[model]/index"
        options={{ headerShown: true, headerBackTitle: 'Back' }}
      />
      <Stack.Screen
        name="[model]/[id]"
        options={{ headerShown: true, headerBackTitle: 'Back' }}
      />
      <Stack.Screen
        name="[model]/new"
        options={{ headerShown: true, title: 'New Record', headerBackTitle: 'Back' }}
      />
    </Stack>
  )
}
