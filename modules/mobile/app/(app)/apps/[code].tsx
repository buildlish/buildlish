import { useEffect } from 'react'
import {
  View,
  Text,
  SectionList,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from 'react-native'
import { useLocalSearchParams, router, Stack } from 'expo-router'
import { Circle, ChevronRight } from 'lucide-react-native'
import * as LucideIcons from 'lucide-react-native'
import { useNavigationStore, type MenuItem } from '../../../stores/navigation'
import { useSidebarStore } from '../../../stores/sidebar'

function getIcon(iconName?: string): React.ComponentType<any> {
  if (!iconName) return Circle
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || Circle
}

export default function AppMenuScreen() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const apps = useNavigationStore((s) => s.apps)
  const loading = useNavigationStore((s) => s.loading)
  const fetchAppsAndMenus = useNavigationStore((s) => s.fetchAppsAndMenus)
  const getMenusForApp = useNavigationStore((s) => s.getMenusForApp)

  const setActiveApp = useSidebarStore((s) => s.setActiveApp)

  useEffect(() => {
    if (apps.length === 0) {
      fetchAppsAndMenus()
    }
  }, [])

  useEffect(() => {
    if (code) setActiveApp(code)
    return () => setActiveApp(null)
  }, [code])

  const app = apps.find((a) => a.code === code)
  const menuTree = getMenusForApp(code)
  const sections = buildSections(menuTree)

  const handleMenuPress = (item: MenuItem) => {
    if (item.model) {
      router.push(`/(app)/${item.model}`)
    }
  }

  if (loading && apps.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <View style={s.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen options={{ title: app?.name || code }} />
      <SectionList
        style={s.container}
        sections={sections}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={s.listContent}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyText}>No menu items configured</Text>
          </View>
        }
        renderSectionHeader={({ section }) =>
          section.title ? (
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>{section.title}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const Icon = getIcon(item.icon)
          return (
            <Pressable
              style={({ pressed }) => [s.menuRow, pressed && s.menuRowPressed]}
              onPress={() => handleMenuPress(item)}
              disabled={!item.model}
            >
              <View style={[s.menuIcon, { backgroundColor: app?.color || '#3b82f6' }]}>
                <Icon size={18} color="#fff" />
              </View>
              <View style={s.menuInfo}>
                <Text style={s.menuName}>{item.name}</Text>
              </View>
              {item.model ? <ChevronRight size={18} color="#ccc" /> : null}
            </Pressable>
          )
        }}
        keyExtractor={(item) => item.id}
      />
    </>
  )
}

interface Section {
  title: string
  data: MenuItem[]
}

function buildSections(menuTree: MenuItem[]): Section[] {
  const sections: Section[] = []

  for (const item of menuTree) {
    if (!item.isVisible || !item.isActive) continue

    if (item.type === 'group' && item.children && item.children.length > 0) {
      const leafItems = collectLeafItems(item.children)
      if (leafItems.length > 0) {
        sections.push({ title: item.name, data: leafItems })
      }
    } else if (item.children && item.children.length > 0) {
      const leafItems = collectLeafItems(item.children)
      if (leafItems.length > 0) {
        sections.push({ title: item.name, data: leafItems })
      }
    } else if (item.model) {
      const lastSection = sections[sections.length - 1]
      if (lastSection && !lastSection.title) {
        lastSection.data.push(item)
      } else {
        sections.push({ title: '', data: [item] })
      }
    }
  }

  return sections
}

function collectLeafItems(items: MenuItem[]): MenuItem[] {
  const result: MenuItem[] = []
  for (const item of items) {
    if (!item.isVisible || !item.isActive) continue
    if (item.children && item.children.length > 0) {
      result.push(...collectLeafItems(item.children))
    } else if (item.model) {
      result.push(item)
    }
  }
  return result
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8f9fa' },
  listContent: { paddingBottom: 24 },
  empty: { alignItems: 'center', paddingVertical: 80 },
  emptyText: { color: '#888', fontSize: 15 },
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  menuRowPressed: {
    backgroundColor: '#f5f5f5',
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuInfo: {
    flex: 1,
    marginLeft: 12,
  },
  menuName: { fontSize: 15, fontWeight: '500', color: '#1a1a1a' },
})
