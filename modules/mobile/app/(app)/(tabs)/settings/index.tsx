import { View, Text, Pressable, Alert, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Sun, Globe, Building2, Info, LogOut, ChevronRight, User } from 'lucide-react-native'
import { useAuthStore } from '../../../../stores/auth'
import { useThemeStore, type Theme } from '../../../../stores/theme'
import { useLocaleStore } from '../../../../stores/locale'

export default function SettingsScreen() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)
  const locale = useLocaleStore((s) => s.locale)

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ])
  }

  const handleThemeChange = () => {
    const themes: Theme[] = ['light', 'dark', 'system']
    const currentIndex = themes.indexOf(theme)
    const nextTheme = themes[(currentIndex + 1) % themes.length]
    setTheme(nextTheme)
  }

  return (
    <SafeAreaView style={s.container}>
      <View style={s.titleWrap}>
        <Text style={s.title}>Settings</Text>
      </View>

      {/* Profile Card */}
      <View style={[s.card, { marginBottom: 12 }]}>
        <View style={s.profileRow}>
          <View style={s.profileAvatar}>
            <User size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profileName}>{user?.displayName || user?.username}</Text>
            {user?.email ? <Text style={s.profileEmail}>{user.email}</Text> : null}
          </View>
        </View>
      </View>

      {/* Settings List */}
      <View style={s.card}>
        <Pressable style={({ pressed }) => [s.row, pressed && s.rowPressed]} onPress={handleThemeChange}>
          <Sun size={18} color="#888" />
          <Text style={s.rowLabel}>Theme</Text>
          <Text style={s.rowValue}>{theme}</Text>
          <ChevronRight size={16} color="#ccc" />
        </Pressable>
        <View style={s.separator} />
        <View style={s.row}>
          <Globe size={18} color="#888" />
          <Text style={s.rowLabel}>Language</Text>
          <Text style={s.rowValue}>{locale}</Text>
        </View>
        {user?.companyName ? (
          <>
            <View style={s.separator} />
            <View style={s.row}>
              <Building2 size={18} color="#888" />
              <Text style={s.rowLabel}>Company</Text>
              <Text style={s.rowValue}>{user.companyName}</Text>
            </View>
          </>
        ) : null}
        <View style={s.separator} />
        <View style={s.row}>
          <Info size={18} color="#888" />
          <Text style={s.rowLabel}>Version</Text>
          <Text style={s.rowValue}>1.0.0</Text>
        </View>
      </View>

      {/* Logout */}
      <View style={{ marginHorizontal: 16, marginTop: 12 }}>
        <Pressable
          style={({ pressed }) => [s.logoutBtn, pressed && { opacity: 0.7 }]}
          onPress={handleLogout}
        >
          <LogOut size={18} color="#dc2626" />
          <Text style={s.logoutText}>Logout</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  titleWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a' },
  card: {
    marginHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eee',
    overflow: 'hidden',
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  profileAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: { fontWeight: '600', fontSize: 15, color: '#1a1a1a' },
  profileEmail: { fontSize: 13, color: '#888', marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  rowPressed: { backgroundColor: '#f5f5f5' },
  rowLabel: { flex: 1, fontSize: 15, color: '#1a1a1a' },
  rowValue: { fontSize: 15, color: '#888', textTransform: 'capitalize' },
  separator: { height: 1, backgroundColor: '#f0f0f0', marginLeft: 44 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dc2626',
  },
  logoutText: { color: '#dc2626', fontWeight: '500', fontSize: 15 },
})
