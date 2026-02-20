import { useEffect, useState } from 'react'
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  StyleSheet,
} from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Search, Box } from 'lucide-react-native'
import * as LucideIcons from 'lucide-react-native'
import { useNavigationStore } from '../../../stores/navigation'

const COLUMNS = 4
const SPACING = 16

function getIconComponent(iconName?: string): React.ComponentType<any> {
  if (!iconName) return Box
  const pascalName = iconName
    .split('-')
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || Box
}

function chunk<T>(arr: T[], size: number): T[][] {
  const rows: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    rows.push(arr.slice(i, i + size))
  }
  return rows
}

export default function AppLauncher() {
  const apps = useNavigationStore((s) => s.apps)
  const loading = useNavigationStore((s) => s.loading)
  const fetchAppsAndMenus = useNavigationStore((s) => s.fetchAppsAndMenus)
  const [search, setSearch] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    fetchAppsAndMenus()
  }, [])

  const onRefresh = async () => {
    setRefreshing(true)
    await fetchAppsAndMenus()
    setRefreshing(false)
  }

  const activeApps = apps.filter((a) => a.status !== 'inactive')
  const filtered = search
    ? activeApps.filter((a) =>
        a.name.toLowerCase().includes(search.toLowerCase())
      )
    : activeApps

  const rows = chunk(filtered, COLUMNS)

  if (loading && apps.length === 0) {
    return (
      <SafeAreaView style={st.container}>
        <View style={st.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={st.container}>
      <View style={st.searchWrap}>
        <View style={st.searchBox}>
          <Search size={16} color="#8e8e93" />
          <TextInput
            style={st.searchInput}
            placeholder="Search apps..."
            placeholderTextColor="#8e8e93"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={st.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {filtered.length === 0 ? (
          <View style={st.empty}>
            <Text style={st.emptyText}>
              {search ? 'No matching apps' : 'No apps available'}
            </Text>
          </View>
        ) : (
          rows.map((row, rowIdx) => (
            <View key={rowIdx} style={st.row}>
              {row.map((app) => {
                const Icon = getIconComponent(app.icon)
                return (
                  <View key={app.id} style={st.cell}>
                    <Pressable
                      style={({ pressed }) => [
                        st.cellInner,
                        pressed && st.cellPressed,
                      ]}
                      onPress={() => router.push(`/(app)/apps/${app.code}`)}
                    >
                      <View
                        style={[
                          st.appIcon,
                          { backgroundColor: app.color || '#3b82f6' },
                        ]}
                      >
                        <Icon size={28} color="#fff" />
                      </View>
                      <Text style={st.appName} numberOfLines={1}>
                        {app.name}
                      </Text>
                    </Pressable>
                  </View>
                )
              })}
              {/* Fill empty slots so last row stays aligned */}
              {row.length < COLUMNS &&
                Array.from({ length: COLUMNS - row.length }).map((_, i) => (
                  <View key={`empty-${i}`} style={st.cell} />
                ))}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f2f7' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    paddingHorizontal: SPACING,
    paddingTop: 8,
    paddingBottom: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    backgroundColor: '#e5e5ea',
    borderRadius: 10,
    paddingHorizontal: 8,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1c1c1e',
    height: 36,
    padding: 0,
  },
  scrollContent: {
    paddingHorizontal: SPACING,
    paddingBottom: 32,
  },
  row: {
    flexDirection: 'row',
    marginTop: SPACING,
  },
  cell: {
    flex: 1,
    marginHorizontal: SPACING / 2,
    alignItems: 'center',
  },
  cellInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellPressed: {
    opacity: 0.5,
  },
  empty: { alignItems: 'center', paddingVertical: 80 },
  emptyText: { color: '#8e8e93', fontSize: 15 },
  appIcon: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  appName: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    color: '#1c1c1e',
    textAlign: 'center',
  },
})
