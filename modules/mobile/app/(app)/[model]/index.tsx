import { useEffect, useState, useCallback } from 'react'
import {
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  StyleSheet,
} from 'react-native'
import { useLocalSearchParams, router, Stack } from 'expo-router'
import { apiFetch } from '../../../lib/api'
import type { ViewDefinition } from '../../../types/view.types'

export default function ListViewScreen() {
  const { model } = useLocalSearchParams<{ model: string }>()
  const [viewDef, setViewDef] = useState<ViewDefinition | null>(null)
  const [records, setRecords] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

  const limit = 20

  const fetchView = useCallback(async () => {
    try {
      const result = await apiFetch(`/api/views/${model}/list`)
      if (result.success && result.view) {
        setViewDef(result.view)
      }
    } catch (err) {
      console.error('Failed to fetch view:', err)
    }
  }, [model])

  const fetchRecords = useCallback(async (pageNum = 1, append = false) => {
    try {
      const offset = (pageNum - 1) * limit
      const searchParam = search ? `&search=${encodeURIComponent(search)}` : ''
      const result = await apiFetch(
        `/api/data/${model}?limit=${limit}&offset=${offset}${searchParam}`
      )
      const data = result.data || []
      if (append) {
        setRecords((prev) => [...prev, ...data])
      } else {
        setRecords(data)
      }
      setHasMore(data.length === limit)
    } catch (err) {
      console.error('Failed to fetch records:', err)
    } finally {
      setLoading(false)
    }
  }, [model, search])

  useEffect(() => {
    fetchView()
    fetchRecords()
  }, [fetchView, fetchRecords])

  const onRefresh = async () => {
    setRefreshing(true)
    setPage(1)
    await fetchRecords(1)
    setRefreshing(false)
  }

  const onEndReached = () => {
    if (!hasMore || loading) return
    const nextPage = page + 1
    setPage(nextPage)
    fetchRecords(nextPage, true)
  }

  const getDisplayFields = (): string[] => {
    if (!viewDef?.fields) return ['name']
    return Object.keys(viewDef.fields).filter((f) => {
      const def = viewDef.fields![f]
      return !def.invisible && f !== 'id'
    }).slice(0, 4)
  }

  const getFieldLabel = (fieldName: string): string => {
    if (!viewDef?.fields?.[fieldName]) return fieldName
    return viewDef.fields[fieldName].string || fieldName
  }

  const formatValue = (value: any): string => {
    if (value === null || value === undefined) return ''
    if (typeof value === 'object' && value.name) return value.name
    if (typeof value === 'object' && value.displayName) return value.displayName
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    return String(value)
  }

  const displayFields = getDisplayFields()
  const titleField = displayFields[0] || 'name'
  const subtitleFields = displayFields.slice(1, 3)
  const modelTitle = viewDef?.name || model || ''

  return (
    <>
      <Stack.Screen options={{ title: modelTitle }} />
      <View style={s.container}>
        {/* Search Bar */}
        <View style={s.searchWrap}>
          <TextInput
            style={s.searchInput}
            placeholder="Search..."
            placeholderTextColor="#999"
            value={search}
            onChangeText={(text) => {
              setSearch(text)
              setPage(1)
              setLoading(true)
              fetchRecords(1)
            }}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>

        {loading && records.length === 0 ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#3b82f6" />
          </View>
        ) : (
          <FlatList
            data={records}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            onEndReached={onEndReached}
            onEndReachedThreshold={0.5}
            contentContainerStyle={s.listContent}
            ItemSeparatorComponent={() => <View style={s.separator} />}
            ListEmptyComponent={
              <View style={s.empty}>
                <Text style={s.emptyText}>No records found</Text>
              </View>
            }
            renderItem={({ item }) => {
              const title = formatValue(item[titleField])
              return (
                <Pressable
                  style={({ pressed }) => [s.row, pressed && s.rowPressed]}
                  onPress={() => router.push(`/(app)/${model}/${item.id}`)}
                >
                  <View style={s.rowAvatar}>
                    <Text style={s.rowAvatarText}>
                      {(title || '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={s.rowInfo}>
                    <Text style={s.rowTitle} numberOfLines={1}>
                      {title}
                    </Text>
                    {subtitleFields.map((field) => {
                      const val = formatValue(item[field])
                      if (!val) return null
                      return (
                        <Text key={field} style={s.rowSub} numberOfLines={1}>
                          {getFieldLabel(field)}: {val}
                        </Text>
                      )
                    })}
                  </View>
                  <Text style={s.chevron}>{'\u203A'}</Text>
                </Pressable>
              )
            }}
            keyExtractor={(item) => item.id}
          />
        )}

        {/* FAB: New Record */}
        {viewDef?.create !== false && (
          <Pressable
            style={({ pressed }) => [s.fab, pressed && { opacity: 0.8 }]}
            onPress={() => router.push(`/(app)/${model}/new`)}
          >
            <Text style={s.fabText}>+</Text>
          </Pressable>
        )}
      </View>
    </>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { paddingHorizontal: 16, paddingVertical: 8 },
  searchInput: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    backgroundColor: '#fff',
    fontSize: 15,
    color: '#1a1a1a',
  },
  listContent: { paddingBottom: 80 },
  separator: { height: 1, backgroundColor: '#f0f0f0' },
  empty: { alignItems: 'center', paddingVertical: 80 },
  emptyText: { color: '#888', fontSize: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  rowPressed: { backgroundColor: '#f5f5f5' },
  rowAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#e8edf2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowAvatarText: { color: '#555', fontWeight: '600', fontSize: 14 },
  rowInfo: { flex: 1, marginLeft: 12 },
  rowTitle: { fontWeight: '500', fontSize: 15, color: '#1a1a1a' },
  rowSub: { fontSize: 13, color: '#888', marginTop: 1 },
  chevron: { fontSize: 22, color: '#ccc', fontWeight: '300' },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    backgroundColor: '#3b82f6',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  fabText: { color: '#fff', fontSize: 28, fontWeight: '300' },
})
