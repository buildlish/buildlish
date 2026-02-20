import { useEffect, useState, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Alert,
  StyleSheet,
} from 'react-native'
import { useLocalSearchParams, router, Stack } from 'expo-router'
import { apiFetch } from '../../../lib/api'
import type { ViewDefinition, FieldDefinition } from '../../../types/view.types'
import { renderField, renderFieldEdit } from '../../../components/views/fields'

export default function FormViewScreen() {
  const { model, id } = useLocalSearchParams<{ model: string; id: string }>()
  const [viewDef, setViewDef] = useState<ViewDefinition | null>(null)
  const [record, setRecord] = useState<any>(null)
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const [viewResult, recordResult] = await Promise.all([
        apiFetch(`/api/views/${model}/form`),
        apiFetch(`/api/data/${model}/${id}`),
      ])
      if (viewResult.success && viewResult.view) {
        setViewDef(viewResult.view)
      }
      if (recordResult.success !== false) {
        const rec = recordResult.data || recordResult
        setRecord(rec)
        setFormData({ ...rec })
      }
    } catch (err) {
      console.error('Failed to fetch data:', err)
    } finally {
      setLoading(false)
    }
  }, [model, id])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleSave = async () => {
    setSaving(true)
    try {
      const changes: Record<string, any> = {}
      for (const [key, value] of Object.entries(formData)) {
        if (record[key] !== value) {
          changes[key] = value
        }
      }
      if (Object.keys(changes).length === 0) {
        setEditing(false)
        setSaving(false)
        return
      }
      await apiFetch(`/api/data/${model}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(changes),
      })
      setRecord({ ...record, ...changes })
      setEditing(false)
      Alert.alert('', 'Saved successfully')
    } catch (err: any) {
      Alert.alert('Error', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = () => {
    Alert.alert('Delete', 'Are you sure you want to delete this record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/data/${model}/${id}`, { method: 'DELETE' })
            router.back()
          } catch (err: any) {
            Alert.alert('Error', err.message)
          }
        },
      },
    ])
  }

  const handleFieldChange = (fieldName: string, value: any) => {
    setFormData((prev) => ({ ...prev, [fieldName]: value }))
  }

  const getFormFields = (): Array<{ name: string; def: FieldDefinition }> => {
    if (!viewDef?.fields) return []

    if (viewDef.layout) {
      const fieldNames: string[] = []
      const addFields = (groups: any[]) => {
        for (const group of groups) {
          if (group.fields) fieldNames.push(...group.fields)
        }
      }
      if (viewDef.layout.header) addFields(viewDef.layout.header)
      if (viewDef.layout.tabs) {
        for (const tab of viewDef.layout.tabs) {
          addFields(tab.groups)
        }
      }
      if (viewDef.layout.footer) addFields(viewDef.layout.footer)
      return fieldNames
        .filter((f) => viewDef.fields![f] && !viewDef.fields![f].invisible)
        .map((f) => ({ name: f, def: viewDef.fields![f] }))
    }

    return Object.entries(viewDef.fields)
      .filter(([name, def]) => !def.invisible && name !== 'id')
      .map(([name, def]) => ({ name, def }))
  }

  const fields = getFormFields()
  const title = record?.name || record?.displayName || record?.title || model

  if (loading) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <View style={st.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: String(title),
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {editing ? (
                <>
                  <Pressable onPress={() => { setFormData({ ...record }); setEditing(false) }}>
                    <Text style={st.headerCancel}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={handleSave} disabled={saving}>
                    <Text style={st.headerSave}>{saving ? '...' : 'Save'}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  {viewDef?.edit !== false && (
                    <Pressable onPress={() => setEditing(true)}>
                      <Text style={st.headerSave}>Edit</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          ),
        }}
      />
      <ScrollView style={st.container} contentContainerStyle={{ padding: 16 }}>
        {fields.map(({ name, def }) => (
          <View key={name} style={st.fieldWrap}>
            <Text style={st.fieldLabel}>
              {def.string || name}
              {def.required ? <Text style={st.required}> *</Text> : null}
            </Text>
            {editing && !def.readonly ? (
              renderFieldEdit(name, def, formData[name], handleFieldChange)
            ) : (
              renderField(name, def, record?.[name])
            )}
          </View>
        ))}

        {!editing && viewDef?.delete !== false && (
          <Pressable
            style={({ pressed }) => [st.deleteBtn, pressed && { opacity: 0.7 }]}
            onPress={handleDelete}
          >
            <Text style={st.deleteText}>Delete</Text>
          </Pressable>
        )}
      </ScrollView>
    </>
  )
}

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  headerCancel: { fontSize: 15, color: '#888' },
  headerSave: { fontSize: 15, color: '#3b82f6', fontWeight: '600' },
  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '500', color: '#888', marginBottom: 4 },
  required: { color: '#dc2626' },
  deleteBtn: {
    marginTop: 24,
    marginBottom: 40,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#dc2626',
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteText: { color: '#dc2626', fontWeight: '500', fontSize: 15 },
})
