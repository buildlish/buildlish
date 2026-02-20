import { View, ActivityIndicator, Text, StyleSheet } from 'react-native'
import { useLocalSearchParams, router, Stack } from 'expo-router'
import { useViewDefinition } from '../../../hooks/useViewDefinition'
import { MobileFormView } from '../../../components/views/MobileFormView'

export default function NewRecordScreen() {
  const { model } = useLocalSearchParams<{ model: string }>()
  const { definition, loading, error } = useViewDefinition(model!, 'form')

  if (loading || !definition) {
    return (
      <>
        <Stack.Screen options={{ title: 'New Record' }} />
        <View style={st.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </>
    )
  }

  if (error) {
    return (
      <>
        <Stack.Screen options={{ title: 'New Record' }} />
        <View style={st.center}>
          <Text style={st.error}>{error}</Text>
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen options={{ title: `New ${definition.name || model || ''}` }} />
      <MobileFormView
        definition={definition}
        mode="create"
        onBack={() => router.back()}
      />
    </>
  )
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb' },
  error: { color: '#dc2626', fontSize: 14, textAlign: 'center', padding: 24 },
})
