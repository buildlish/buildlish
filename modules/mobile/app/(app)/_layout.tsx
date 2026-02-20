import { View, StyleSheet } from 'react-native'
import { Stack } from 'expo-router'
import { Sidebar } from '../../components/layout/Sidebar'

export default function AppLayout() {
  return (
    <View style={st.root}>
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
      <Sidebar />
    </View>
  )
}

const st = StyleSheet.create({
  root: { flex: 1 },
})
