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
import { renderFieldEdit } from '../../../components/views/fields'

export default function NewRecordScreen() {
  const { model } = useLocalSearchParams<{ model: string }>()
  const [viewDef, setViewDef] = useState<ViewDefinition | null>(null)
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const fetchView = useCallback(async () => {
    try {
      const result = await apiFetch(`/api/views/${model}/form`)
      if (result.success && result.view) {
        setViewDef(result.view)
      }
    } catch (err) {
      console.error('Failed to fetch view:', err)
    } finally {
      setLoading(false)
    }
  }, [model])

  useEffect(() => {
    fetchView()
  }, [fetchView])

  const handleSave = async () => {
    setSaving(true)
    try {
      const result = await apiFetch(`/api/data/${model}`, {
        method: 'POST',
        body: JSON.stringify(formData),
      })
      const newId = result.data?.id || result.id
      if (newId) {
        router.replace(`/(app)/${model}/${newId}`)
      } else {
        router.back()
      }
    } catch (err: any) {
      Alert.alert('Error', err.message)
    } finally {
      setSaving(false)
    }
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
        .filter((f) => viewDef.fields![f] && !viewDef.fields![f].invisible && !viewDef.fields![f].readonly)
        .map((f) => ({ name: f, def: viewDef.fields![f] }))
    }

    return Object.entries(viewDef.fields)
      .filter(([name, def]) => !def.invisible && !def.readonly && name !== 'id')
      .map(([name, def]) => ({ name, def }))
  }

  const fields = getFormFields()

  if (loading) {
    return (
      <>
        <Stack.Screen options={{ title: 'New Record' }} />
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
          title: 'New Record',
          headerRight: () => (
            <Pressable onPress={handleSave} disabled={saving}>
              <Text style={st.headerSave}>{saving ? '...' : 'Save'}</Text>
            </Pressable>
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
            {renderFieldEdit(name, def, formData[name], handleFieldChange)}
          </View>
        ))}
      </ScrollView>
    </>
  )
}

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  headerSave: { fontSize: 15, color: '#3b82f6', fontWeight: '600' },
  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '500', color: '#888', marginBottom: 4 },
  required: { color: '#dc2626' },
})
