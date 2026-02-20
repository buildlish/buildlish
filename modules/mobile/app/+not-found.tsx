import { View, Text, StyleSheet } from 'react-native'
import { Link, Stack } from 'expo-router'

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not Found' }} />
      <View style={st.container}>
        <Text style={st.title}>This screen doesn't exist.</Text>
        <Link href="/" style={st.linkWrap}>
          <Text style={st.linkText}>Go to home screen</Text>
        </Link>
      </View>
    </>
  )
}

const st = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 16 },
  linkWrap: { marginTop: 16 },
  linkText: { color: '#3b82f6', fontSize: 15 },
})
