import React, { useEffect, useRef, useState } from 'react'
import {
  View, Text, Pressable, ScrollView, Animated,
  Dimensions, StyleSheet,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import {
  X, ChevronRight, LogOut, Settings,
  Bell, Home, Box, Circle,
} from 'lucide-react-native'
import * as LucideIcons from 'lucide-react-native'
import { useSidebarStore } from '../../stores/sidebar'
import { useAuthStore } from '../../stores/auth'
import { useNavigationStore, type MenuItem } from '../../stores/navigation'

const SIDEBAR_WIDTH = Dimensions.get('window').width * 0.82

function getIcon(iconName?: string): React.ComponentType<any> {
  if (!iconName) return Box
  const pascal = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascal] || Box
}

// Same helpers as [code].tsx — flatten menu tree into sections
interface Section {
  title: string
  data: MenuItem[]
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

function buildSections(menuTree: MenuItem[]): Section[] {
  const sections: Section[] = []
  for (const item of menuTree) {
    if (!item.isVisible || !item.isActive) continue
    if ((item.type === 'group' || (item.children && item.children.length > 0)) && item.children) {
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

export function Sidebar() {
  const isOpen = useSidebarStore((s) => s.isOpen)
  const close = useSidebarStore((s) => s.close)
  const activeAppCode = useSidebarStore((s) => s.activeAppCode)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const apps = useNavigationStore((s) => s.apps)
  const getMenusForApp = useNavigationStore((s) => s.getMenusForApp)

  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current
  const overlayAnim = useRef(new Animated.Value(0)).current
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setVisible(true)
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(overlayAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start()
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -SIDEBAR_WIDTH,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(overlayAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => setVisible(false))
    }
  }, [isOpen])

  const navigate = (path: string) => {
    close()
    setTimeout(() => router.push(path as any), 100)
  }

  const handleLogout = async () => {
    close()
    await logout()
  }

  if (!visible) return null

  const initials = (user?.displayName || user?.username || '?')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  // Build menu content based on active app
  const activeApp = activeAppCode ? apps.find((a) => a.code === activeAppCode) : null
  const menuTree = activeAppCode ? getMenusForApp(activeAppCode) : []
  const sections = activeAppCode ? buildSections(menuTree) : []
  const appColor = activeApp?.color || '#3b82f6'

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Backdrop */}
      <Animated.View style={[st.overlay, { opacity: overlayAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>

      {/* Sidebar panel */}
      <Animated.View
        style={[st.sidebar, { transform: [{ translateX: slideAnim }] }]}
      >
        <SafeAreaView style={st.sidebarInner} edges={['top', 'bottom', 'left']}>
          {/* Header - User profile */}
          <View style={st.header}>
            <View style={st.headerTop}>
              <View style={st.avatar}>
                <Text style={st.avatarText}>{initials}</Text>
              </View>
              <Pressable onPress={close} hitSlop={8}>
                <X size={22} color="#6b7280" />
              </Pressable>
            </View>
            <Text style={st.userName} numberOfLines={1}>
              {user?.displayName || user?.username || 'User'}
            </Text>
            {user?.email && (
              <Text style={st.userEmail} numberOfLines={1}>{user.email}</Text>
            )}
            {user?.companyName && (
              <Text style={st.companyName} numberOfLines={1}>{user.companyName}</Text>
            )}
          </View>

          {/* Quick links */}
          <View style={st.quickLinks}>
            <Pressable
              style={({ pressed }) => [st.quickLink, pressed && st.pressed]}
              onPress={() => navigate('/(app)/(tabs)')}
            >
              <Home size={20} color="#3b82f6" />
              <Text style={st.quickLinkText}>Home</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [st.quickLink, pressed && st.pressed]}
              onPress={() => navigate('/(app)/(tabs)/notifications')}
            >
              <Bell size={20} color="#3b82f6" />
              <Text style={st.quickLinkText}>Notifications</Text>
            </Pressable>
          </View>

          <View style={st.divider} />

          {/* Main content area */}
          <ScrollView style={st.menuScroll} showsVerticalScrollIndicator={false}>
            {activeApp ? (
              <>
                {/* Active app header */}
                <View style={st.activeAppBanner}>
                  <View style={[st.activeAppIcon, { backgroundColor: appColor }]}>
                    {React.createElement(getIcon(activeApp.icon), { size: 18, color: '#fff' })}
                  </View>
                  <Text style={st.activeAppName}>{activeApp.name}</Text>
                </View>

                {/* Sections + menu rows — same style as [code].tsx */}
                {sections.map((section, sIdx) => (
                  <View key={sIdx}>
                    {section.title ? (
                      <View style={st.sectionHeader}>
                        <Text style={st.sectionTitle}>{section.title}</Text>
                      </View>
                    ) : null}
                    {section.data.map((item) => {
                      const Icon = getIcon(item.icon) || Circle
                      return (
                        <Pressable
                          key={item.id}
                          style={({ pressed }) => [st.menuRow, pressed && st.menuRowPressed]}
                          onPress={() => {
                            if (item.model) navigate(`/(app)/${item.model}`)
                          }}
                          disabled={!item.model}
                        >
                          <View style={[st.menuIcon, { backgroundColor: appColor }]}>
                            <Icon size={16} color="#fff" />
                          </View>
                          <Text style={st.menuName} numberOfLines={1}>{item.name}</Text>
                          {item.model && <ChevronRight size={16} color="#ccc" />}
                        </Pressable>
                      )
                    })}
                  </View>
                ))}

                {sections.length === 0 && (
                  <View style={st.empty}>
                    <Text style={st.emptyText}>No menu items</Text>
                  </View>
                )}
              </>
            ) : (
              <>
                {/* No active app — show all apps as a list */}
                <Text style={st.allAppsTitle}>APPS</Text>
                {apps.map((app) => {
                  const AppIcon = getIcon(app.icon)
                  return (
                    <Pressable
                      key={app.id}
                      style={({ pressed }) => [st.menuRow, pressed && st.menuRowPressed]}
                      onPress={() => navigate(`/(app)/apps/${app.code}`)}
                    >
                      <View style={[st.menuIcon, { backgroundColor: app.color || '#3b82f6' }]}>
                        <AppIcon size={16} color="#fff" />
                      </View>
                      <Text style={st.menuName} numberOfLines={1}>{app.name}</Text>
                      <ChevronRight size={16} color="#ccc" />
                    </Pressable>
                  )
                })}
              </>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={st.footer}>
            <Pressable
              style={({ pressed }) => [st.footerItem, pressed && st.pressed]}
              onPress={() => navigate('/(app)/(tabs)/settings')}
            >
              <Settings size={20} color="#6b7280" />
              <Text style={st.footerText}>Settings</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [st.footerItem, pressed && st.pressed]}
              onPress={handleLogout}
            >
              <LogOut size={20} color="#dc2626" />
              <Text style={[st.footerText, { color: '#dc2626' }]}>Logout</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  )
}

const st = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: SIDEBAR_WIDTH,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 16,
  },
  sidebarInner: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  userName: { fontSize: 17, fontWeight: '600', color: '#111827' },
  userEmail: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  companyName: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  quickLinks: { paddingVertical: 8 },
  quickLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  quickLinkText: { fontSize: 15, fontWeight: '500', color: '#111827' },
  divider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  menuScroll: { flex: 1 },

  // Active app banner
  activeAppBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 10,
  },
  activeAppIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeAppName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },

  // Section headers — same as [code].tsx
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Menu rows — same as [code].tsx
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  menuRowPressed: { backgroundColor: '#f5f5f5' },
  menuIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#1a1a1a',
    marginLeft: 12,
  },

  // All apps list (when no active app)
  allAppsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9ca3af',
    letterSpacing: 0.8,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },

  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { color: '#9ca3af', fontSize: 14 },

  pressed: { backgroundColor: '#f9fafb' },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    paddingVertical: 4,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  footerText: { fontSize: 15, fontWeight: '500', color: '#374151' },
})
