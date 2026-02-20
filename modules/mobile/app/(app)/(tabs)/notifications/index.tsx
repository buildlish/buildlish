import { useEffect, useState, useCallback } from 'react'
import { View, Text, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Bell } from 'lucide-react-native'
import { apiFetch } from '../../../../lib/api'

interface Notification {
  id: string
  title: string
  body?: string
  type?: string
  isRead?: boolean
  createdAt?: string
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [loading, setLoading] = useState(true)

  const fetchNotifications = useCallback(async () => {
    try {
      const result = await apiFetch('/api/v1/notifications?limit=50')
      setNotifications(result.data || [])
    } catch (err) {
      console.error('Failed to fetch notifications:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  const onRefresh = async () => {
    setRefreshing(true)
    await fetchNotifications()
    setRefreshing(false)
  }

  return (
    <SafeAreaView style={s.container}>
      <View style={s.titleWrap}>
        <Text style={s.title}>Notifications</Text>
      </View>

      <FlatList
        data={notifications}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ paddingBottom: 24 }}
        ItemSeparatorComponent={() => <View style={s.separator} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Bell size={32} color="#ccc" />
            <Text style={s.emptyText}>
              {loading ? 'Loading...' : 'No notifications'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              s.notifRow,
              !item.isRead && s.notifUnread,
              pressed && s.notifPressed,
            ]}
          >
            <View style={s.notifDotWrap}>
              {!item.isRead ? <View style={s.dot} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.notifTitle, !item.isRead && s.notifTitleBold]} numberOfLines={1}>
                {item.title}
              </Text>
              {item.body ? (
                <Text style={s.notifBody} numberOfLines={2}>{item.body}</Text>
              ) : null}
            </View>
          </Pressable>
        )}
        keyExtractor={(item) => item.id}
      />
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  titleWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, backgroundColor: '#f8f9fa' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a' },
  separator: { height: 1, backgroundColor: '#f0f0f0' },
  empty: { alignItems: 'center', paddingVertical: 80, gap: 12 },
  emptyText: { color: '#888', fontSize: 15 },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
  },
  notifUnread: { backgroundColor: '#f0f7ff' },
  notifPressed: { backgroundColor: '#f5f5f5' },
  notifDotWrap: { width: 20, paddingTop: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3b82f6' },
  notifTitle: { fontSize: 15, color: '#1a1a1a' },
  notifTitleBold: { fontWeight: '600' },
  notifBody: { fontSize: 13, color: '#888', marginTop: 2 },
})
