import React, { useState, useEffect } from 'react'
import {
  View, Text, Pressable, Modal, FlatList, TextInput,
  ActivityIndicator, StyleSheet,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { FieldLabel } from './FieldLabel'
import { ChevronDown, Search, X } from 'lucide-react-native'
import { apiFetch } from '../../../lib/api'
import { modelToEndpoint } from '../../../lib/utils'

interface Many2OneFieldProps {
  name: string
  label: string
  value?: string | number | { id: string; name?: string; displayName?: string }
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
  relation?: string
}

function getDisplayName(opt: any): string {
  return opt?.displayName || opt?.display_name || opt?.name || opt?.title || opt?.label || String(opt?.id ?? '')
}

export function Many2OneField({
  label, value, onChange, required, readonly, placeholder, error, relation,
}: Many2OneFieldProps) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  // Resolve selected display name
  const valueId = typeof value === 'object' ? value?.id : value
  const valueName = typeof value === 'object' ? getDisplayName(value) : null
  const [selectedName, setSelectedName] = useState(valueName || '')

  useEffect(() => {
    if (valueName) setSelectedName(valueName)
  }, [valueName])

  const fetchOptions = async (searchTerm = '') => {
    if (!relation) return
    setLoading(true)
    try {
      const endpoint = modelToEndpoint(relation)
      const params = new URLSearchParams({ limit: '100' })
      if (searchTerm) params.set('search', searchTerm)
      const res = await apiFetch<any>(`/api/data/${endpoint}?${params}`)
      const data = res.data || res
      setOptions(Array.isArray(data) ? data : [])
    } catch {
      setOptions([])
    } finally {
      setLoading(false)
    }
  }

  const handleOpen = () => {
    setOpen(true)
    setSearch('')
    fetchOptions()
  }

  const handleSelect = (opt: any) => {
    onChange?.(opt.id)
    setSelectedName(getDisplayName(opt))
    setOpen(false)
  }

  const handleSearch = (text: string) => {
    setSearch(text)
    fetchOptions(text)
  }

  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        <Text style={st.readOnly}>{selectedName || '—'}</Text>
      </View>
    )
  }

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <Pressable
        style={[st.trigger, error && st.triggerError]}
        onPress={handleOpen}
      >
        <Text style={[st.triggerText, !selectedName && st.placeholder]}>
          {selectedName || placeholder || 'Select...'}
        </Text>
        <ChevronDown size={18} color="#6b7280" />
      </Pressable>

      <Modal visible={open} animationType="slide" transparent>
        <View style={st.overlay}>
          <SafeAreaView style={st.modal}>
            <View style={st.modalHeader}>
              <Text style={st.modalTitle}>{label}</Text>
              <Pressable onPress={() => setOpen(false)}>
                <X size={24} color="#374151" />
              </Pressable>
            </View>

            <View style={st.searchWrap}>
              <Search size={16} color="#9ca3af" />
              <TextInput
                style={st.searchInput}
                placeholder="Search..."
                placeholderTextColor="#9ca3af"
                value={search}
                onChangeText={handleSearch}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {loading ? (
              <ActivityIndicator style={{ padding: 24 }} color="#3b82f6" />
            ) : (
              <FlatList
                data={options}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <Pressable style={st.option} onPress={() => handleSelect(item)}>
                    <Text style={[st.optionText, String(item.id) === String(valueId) && st.optionSelected]}>
                      {getDisplayName(item)}
                    </Text>
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text style={st.empty}>No results</Text>
                }
              />
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  trigger: {
    height: 44,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
  },
  triggerError: { borderColor: '#ef4444' },
  triggerText: { fontSize: 15, color: '#111827', flex: 1 },
  placeholder: { color: '#9ca3af' },
  readOnly: { fontSize: 15, color: '#111827', paddingVertical: 10 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#111827' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 12,
    paddingHorizontal: 10,
    height: 40,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 15, color: '#111827', height: 40, padding: 0 },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f3f4f6',
  },
  optionText: { fontSize: 15, color: '#374151' },
  optionSelected: { color: '#3b82f6', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#9ca3af', padding: 24, fontSize: 15 },
})
