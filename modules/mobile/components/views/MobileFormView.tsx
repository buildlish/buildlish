import React, { useState, useEffect } from 'react'
import {
  View, Text, ScrollView, Pressable, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native'
import { router } from 'expo-router'
import { apiFetch } from '../../lib/api'
import { modelToEndpoint } from '../../lib/utils'
import { renderField } from './fields'
import { FormGroup } from './FormGroup'
import { FormTabs } from './FormTabs'
import type { ViewDefinition, LayoutDefinition, GroupDefinition, FieldDefinition } from '../../types/view.types'

interface MobileFormViewProps {
  definition: ViewDefinition
  recordId?: string
  mode?: 'create' | 'edit' | 'view'
  onBack?: () => void
}

const SYSTEM_FIELDS = [
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId',
]

/** Auto-generates a layout from flat fields object */
function autoLayout(fields: Record<string, FieldDefinition>): LayoutDefinition {
  const fieldNames = Object.keys(fields).filter((f) => !SYSTEM_FIELDS.includes(f))
  const primary: string[] = []
  const relations: string[] = []
  const details: string[] = []
  const meta: string[] = []

  for (const name of fieldNames) {
    const def = fields[name]
    if (def.invisible) continue
    const type = def.type
    if (type === 'many2one' || type === 'relation') relations.push(name)
    else if (['text', 'html', 'json', 'jsonb', 'xml'].includes(type)) details.push(name)
    else if (['boolean', 'color', 'uuid'].includes(type)) meta.push(name)
    else primary.push(name)
  }

  const groups: GroupDefinition[] = []
  if (primary.length) groups.push({ string: 'General', columns: 1, fields: primary })
  if (relations.length) groups.push({ string: 'Relations', columns: 1, fields: relations })
  if (details.length) groups.push({ string: 'Details', columns: 1, fields: details })
  if (meta.length) groups.push({ string: 'Other', columns: 1, fields: meta })
  return { header: groups }
}

export function MobileFormView({ definition, recordId, mode: initialMode, onBack }: MobileFormViewProps) {
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [originalData, setOriginalData] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(
    initialMode || (recordId ? 'view' : 'create')
  )
  const [activeTab, setActiveTab] = useState('')

  const fields = definition.fields || {}
  const endpoint = modelToEndpoint(definition.model)

  // Resolve layout
  const layout: LayoutDefinition = definition.layout
    || (definition.groups ? { header: definition.groups } : autoLayout(fields))

  // Set default active tab
  useEffect(() => {
    if (layout.tabs?.length && !activeTab) {
      setActiveTab(layout.tabs[0].name)
    }
  }, [layout.tabs])

  // Fetch record
  useEffect(() => {
    if (recordId) fetchRecord()
  }, [recordId])

  const fetchRecord = async () => {
    try {
      setLoading(true)
      const res = await apiFetch<any>(`/api/data/${endpoint}/${recordId}`)
      const data = res.data || res
      setFormData(data)
      setOriginalData(data)
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to load record')
    } finally {
      setLoading(false)
    }
  }

  const handleFieldChange = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleSave = async () => {
    try {
      setSaving(true)

      // Strip system fields and __translations keys
      const payload: Record<string, any> = {}
      for (const [key, value] of Object.entries(formData)) {
        if (SYSTEM_FIELDS.includes(key)) continue
        if (key.endsWith('__translations')) continue
        // For one2many fields, skip (handle separately in future)
        const fieldDef = fields[key]
        if (fieldDef?.type === 'one2many') continue
        payload[key] = value
      }

      const url = recordId
        ? `/api/data/${endpoint}/${recordId}`
        : `/api/data/${endpoint}`

      const res = await apiFetch<any>(url, {
        method: recordId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })

      const savedData = res.data || res
      const savedId = savedData?.id || recordId

      if (!recordId && savedId) {
        // Created new record — navigate to it
        router.replace(`/(app)/${definition.model}/${savedId}`)
      } else {
        // Updated — refresh and switch to view mode
        if (savedId) {
          const refreshRes = await apiFetch<any>(`/api/data/${endpoint}/${savedId}`)
          const refreshData = refreshRes.data || refreshRes
          setFormData(refreshData)
          setOriginalData(refreshData)
        }
        setMode('view')
      }
    } catch (err: any) {
      Alert.alert('Save Failed', err.message || 'Could not save record')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!recordId) return
    Alert.alert('Delete Record', 'Are you sure you want to delete this record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/data/${endpoint}/${recordId}`, { method: 'DELETE' })
            if (onBack) onBack()
            else router.back()
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Delete failed')
          }
        },
      },
    ])
  }

  const renderGroups = (groups: GroupDefinition[]) => {
    return groups.map((group, idx) => (
      <FormGroup
        key={idx}
        group={group}
        fields={fields}
        formData={formData}
        onFieldChange={handleFieldChange}
        readonly={mode === 'view'}
        errors={errors}
      />
    ))
  }

  if (loading) {
    return (
      <View style={st.center}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    )
  }

  return (
    <KeyboardAvoidingView
      style={st.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Top action bar */}
      <View style={st.actionBar}>
        {mode === 'view' ? (
          <>
            {definition.edit !== false && (
              <Pressable style={st.actionBtn} onPress={() => setMode('edit')}>
                <Text style={st.actionBtnText}>Edit</Text>
              </Pressable>
            )}
            {definition.delete !== false && recordId && (
              <Pressable style={st.deleteBtn} onPress={handleDelete}>
                <Text style={st.deleteBtnText}>Delete</Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Pressable
              style={[st.saveBtn, saving && st.saveBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={st.saveBtnText}>Save</Text>
              )}
            </Pressable>
            {recordId && (
              <Pressable
                style={st.cancelBtn}
                onPress={() => {
                  setFormData(originalData)
                  setMode('view')
                }}
              >
                <Text style={st.cancelBtnText}>Cancel</Text>
              </Pressable>
            )}
          </>
        )}
      </View>

      <ScrollView
        style={st.scroll}
        contentContainerStyle={st.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header groups */}
        {layout.header && renderGroups(layout.header)}

        {/* Tabs */}
        {layout.tabs && layout.tabs.length > 0 && (
          <>
            <FormTabs
              tabs={layout.tabs.map((t) => t.name)}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
            {layout.tabs.map((tab) =>
              tab.name === activeTab ? (
                <View key={tab.name}>{renderGroups(tab.groups)}</View>
              ) : null
            )}
          </>
        )}

        {/* Footer groups */}
        {layout.footer && renderGroups(layout.footer)}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const st = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
    gap: 8,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#3b82f6',
  },
  actionBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  saveBtn: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#10b981',
    minWidth: 70,
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  cancelBtnText: { color: '#374151', fontSize: 14, fontWeight: '500' },
  deleteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
  },
  deleteBtnText: { color: '#dc2626', fontSize: 14, fontWeight: '500' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
})
