import { View, ActivityIndicator, Text, StyleSheet } from 'react-native'
import { useLocalSearchParams, router, Stack } from 'expo-router'
import { useViewDefinition } from '../../../hooks/useViewDefinition'
import { MobileListView } from '../../../components/views/MobileListView'

export default function ListViewScreen() {
  const { model } = useLocalSearchParams<{ model: string }>()
  const { definition, loading, error } = useViewDefinition(model!, 'list')

  const modelTitle = definition?.name || model || ''

  if (loading || !definition) {
    return (
      <>
        <Stack.Screen options={{ title: modelTitle }} />
        <View style={st.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </>
    )
  }

  if (error) {
    return (
      <>
        <Stack.Screen options={{ title: modelTitle }} />
        <View style={st.center}>
          <Text style={st.error}>{error}</Text>
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen options={{ title: modelTitle }} />
      <MobileListView
        definition={definition}
        onRecordPress={(id) => router.push(`/(app)/${model}/${id}`)}
        onCreate={() => router.push(`/(app)/${model}/new`)}
      />
    </>
  )
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb' },
  error: { color: '#dc2626', fontSize: 14, textAlign: 'center', padding: 24 },
})
