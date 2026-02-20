import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, FlatList, Pressable, TextInput, RefreshControl,
  ActivityIndicator, StyleSheet,
} from 'react-native'
import { Search } from 'lucide-react-native'
import { apiFetch } from '../../lib/api'
import { modelToEndpoint } from '../../lib/utils'
import { formatDate, formatCurrency } from '../../lib/formatters'
import type { ViewDefinition, FieldDefinition, FilterDefinition } from '../../types/view.types'

interface MobileListViewProps {
  definition: ViewDefinition
  onRecordPress?: (id: string) => void
  onCreate?: () => void
}

const PAGE_SIZE = 25

function getDisplayValue(value: any, fieldDef?: FieldDefinition): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') {
    return value.displayName || value.display_name || value.name || value.title || String(value.id ?? '')
  }
  if (fieldDef?.type === 'date') return formatDate(value)
  if (fieldDef?.type === 'datetime') return formatDate(value, 'yyyy-MM-dd HH:mm')
  if (fieldDef?.type === 'selection' && fieldDef.selection) {
    const match = fieldDef.selection.find(([k]) => k === String(value))
    return match ? match[1] : String(value)
  }
  if (fieldDef?.type === 'monetary' || fieldDef?.type === 'money') {
    return formatCurrency(value, fieldDef.currency)
  }
  return String(value)
}

export function MobileListView({ definition, onRecordPress, onCreate }: MobileListViewProps) {
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<string | null>(null)

  const fields = definition.fields || {}
  const fieldNames = Object.keys(fields).filter(
    (f) => !fields[f].invisible && !['id', 'created_at', 'updated_at', 'createdAt', 'updatedAt'].includes(f)
  )
  const endpoint = modelToEndpoint(definition.model)
  const filters = definition.filters || []

  // Pick fields to display in list rows (title + up to 3 subtitle fields)
  const titleField = fieldNames[0] || 'name'
  const subtitleFields = fieldNames.slice(1, 4)

  const fetchData = useCallback(async (pageNum: number, searchTerm: string, append = false) => {
    try {
      if (pageNum === 1 && !append) setLoading(true)

      const params = new URLSearchParams({
        page: String(pageNum),
        limit: String(PAGE_SIZE),
      })
      if (searchTerm) params.set('search', searchTerm)

      // Apply filter domain
      if (activeFilter) {
        const filter = filters.find((f) => f.id === activeFilter)
        if (filter?.domain) params.set('domain', JSON.stringify(filter.domain))
      }

      const res = await apiFetch<any>(`/api/data/${endpoint}?${params}`)
      const items = res.data || res
      const arr = Array.isArray(items) ? items : []
      const meta = res.meta

      if (append) {
        setData((prev) => [...prev, ...arr])
      } else {
        setData(arr)
      }

      setHasMore(meta ? pageNum < meta.pages : arr.length === PAGE_SIZE)
    } catch (err) {
      console.error('List fetch error:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
      setLoadingMore(false)
    }
  }, [endpoint, activeFilter, filters])

  useEffect(() => {
    setPage(1)
    fetchData(1, search)
  }, [search, activeFilter])

  const onRefresh = () => {
    setRefreshing(true)
    setPage(1)
    fetchData(1, search)
  }

  const onEndReached = () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    const nextPage = page + 1
    setPage(nextPage)
    fetchData(nextPage, search, true)
  }

  const renderRow = ({ item }: { item: any }) => {
    const title = getDisplayValue(item[titleField], fields[titleField]) || `#${item.id}`
    return (
      <Pressable
        style={({ pressed }) => [st.row, pressed && st.rowPressed]}
        onPress={() => onRecordPress?.(item.id)}
      >
        {/* Avatar circle */}
        <View style={st.avatar}>
          <Text style={st.avatarText}>
            {(title[0] || '#').toUpperCase()}
          </Text>
        </View>

        <View style={st.rowContent}>
          <Text style={st.rowTitle} numberOfLines={1}>{title}</Text>
          {subtitleFields.map((f) => {
            const val = getDisplayValue(item[f], fields[f])
            if (!val) return null
            return (
              <Text key={f} style={st.rowSubtitle} numberOfLines={1}>
                {fields[f]?.string || f}: {val}
              </Text>
            )
          })}
        </View>
      </Pressable>
    )
  }

  return (
    <View style={st.container}>
      {/* Search bar */}
      {definition.search !== false && (
        <View style={st.searchWrap}>
          <View style={st.searchBox}>
            <Search size={16} color="#9ca3af" />
            <TextInput
              style={st.searchInput}
              placeholder="Search..."
              placeholderTextColor="#9ca3af"
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>
        </View>
      )}

      {/* Filter pills */}
      {filters.length > 0 && (
        <View style={st.filterWrap}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={[{ id: '__all', name: 'All' } as any, ...filters]}
            keyExtractor={(f) => f.id}
            contentContainerStyle={st.filterList}
            renderItem={({ item: f }) => {
              const active = f.id === '__all' ? !activeFilter : activeFilter === f.id
              return (
                <Pressable
                  style={[st.filterPill, active && st.filterPillActive]}
                  onPress={() => setActiveFilter(f.id === '__all' ? null : f.id)}
                >
                  <Text style={[st.filterText, active && st.filterTextActive]}>
                    {f.name}
                  </Text>
                </Pressable>
              )
            }}
          />
        </View>
      )}

      {/* List */}
      {loading && data.length === 0 ? (
        <View style={st.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderRow}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator style={{ padding: 16 }} color="#3b82f6" />
            ) : null
          }
          ListEmptyComponent={
            <View style={st.empty}>
              <Text style={st.emptyText}>No records found</Text>
            </View>
          }
          contentContainerStyle={data.length === 0 ? st.emptyContainer : undefined}
        />
      )}

      {/* FAB create button */}
      {definition.create !== false && onCreate && (
        <Pressable style={st.fab} onPress={onCreate}>
          <Text style={st.fabText}>+</Text>
        </Pressable>
      )}
    </View>
  )
}

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: '#fff',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
    height: 38,
    padding: 0,
  },
  filterWrap: {
    backgroundColor: '#fff',
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  filterList: { paddingHorizontal: 16, gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
  },
  filterPillActive: { backgroundColor: '#3b82f6' },
  filterText: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  filterTextActive: { color: '#fff' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f3f4f6',
    gap: 12,
  },
  rowPressed: { backgroundColor: '#f9fafb' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '600', color: '#4f46e5' },
  rowContent: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  rowSubtitle: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 15, color: '#9ca3af' },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: { fontSize: 28, color: '#fff', fontWeight: '300', marginTop: -2 },
})
