import { View, ActivityIndicator, Text, StyleSheet } from 'react-native'
import { useLocalSearchParams, router, Stack } from 'expo-router'
import { useViewDefinition } from '../../../hooks/useViewDefinition'
import { MobileFormView } from '../../../components/views/MobileFormView'

export default function FormViewScreen() {
  const { model, id } = useLocalSearchParams<{ model: string; id: string }>()
  const { definition, loading, error } = useViewDefinition(model!, 'form')

  if (loading || !definition) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <View style={st.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </>
    )
  }

  if (error) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <View style={st.center}>
          <Text style={st.error}>{error}</Text>
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen options={{ title: definition.name || model || '' }} />
      <MobileFormView
        definition={definition}
        recordId={id}
        mode="view"
        onBack={() => router.back()}
      />
    </>
  )
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb' },
  error: { color: '#dc2626', fontSize: 14, textAlign: 'center', padding: 24 },
})
