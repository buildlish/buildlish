import React from 'react'
import { View, Text, TextInput, Switch, Pressable, Platform, StyleSheet } from 'react-native'
import type { FieldDefinition } from '../../../types/view.types'
import { formatDate, formatDatetime, formatCurrency, formatNumber } from '../../../lib/formatters'

/**
 * Render a field value in read-only mode
 */
export function renderField(
  fieldName: string,
  fieldDef: FieldDefinition,
  value: any
): React.ReactElement {
  const displayValue = getDisplayValue(value, fieldDef)

  return (
    <View style={st.readonlyWrap}>
      <Text style={st.readonlyText} numberOfLines={3}>
        {displayValue || '\u2014'}
      </Text>
    </View>
  )
}

/**
 * Render a field in edit mode
 */
export function renderFieldEdit(
  fieldName: string,
  fieldDef: FieldDefinition,
  value: any,
  onChange: (fieldName: string, value: any) => void
): React.ReactElement {
  const type = fieldDef.widget || fieldDef.type

  switch (type) {
    case 'boolean':
      return (
        <BooleanFieldEdit
          value={value}
          onChange={(v) => onChange(fieldName, v)}
        />
      )

    case 'integer':
      return (
        <NumericFieldEdit
          value={value}
          onChange={(v) => onChange(fieldName, v)}
          decimal={false}
        />
      )

    case 'float':
    case 'decimal':
    case 'monetary':
      return (
        <NumericFieldEdit
          value={value}
          onChange={(v) => onChange(fieldName, v)}
          decimal={true}
        />
      )

    case 'text':
    case 'html':
      return (
        <TextFieldEdit
          value={value}
          onChange={(v) => onChange(fieldName, v)}
          multiline
        />
      )

    case 'date':
      return (
        <StringFieldEdit
          value={value ? formatDate(value) : ''}
          onChange={(v) => onChange(fieldName, v)}
          placeholder="YYYY-MM-DD"
          keyboardType="default"
        />
      )

    case 'datetime':
      return (
        <StringFieldEdit
          value={value ? formatDatetime(value) : ''}
          onChange={(v) => onChange(fieldName, v)}
          placeholder="YYYY-MM-DD HH:mm"
          keyboardType="default"
        />
      )

    case 'selection':
      return (
        <SelectionFieldEdit
          value={value}
          selections={fieldDef.selection || []}
          onChange={(v) => onChange(fieldName, v)}
        />
      )

    case 'many2one':
      return (
        <Many2OneFieldDisplay value={value} />
      )

    case 'password':
      return (
        <StringFieldEdit
          value={value || ''}
          onChange={(v) => onChange(fieldName, v)}
          secureTextEntry
        />
      )

    default:
      return (
        <StringFieldEdit
          value={value != null ? String(value) : ''}
          onChange={(v) => onChange(fieldName, v)}
        />
      )
  }
}

// --- Read-only value formatter ---

function getDisplayValue(value: any, fieldDef: FieldDefinition): string {
  if (value === null || value === undefined) return ''
  const type = fieldDef.widget || fieldDef.type

  switch (type) {
    case 'boolean':
      return value ? '\u2713 Yes' : '\u2717 No'
    case 'date':
      return formatDate(value)
    case 'datetime':
      return formatDatetime(value)
    case 'monetary':
    case 'currency':
      return formatCurrency(value, fieldDef.currency)
    case 'float':
    case 'decimal':
      return formatNumber(value, fieldDef.digits?.[1] || 2)
    case 'integer':
      return formatNumber(value, 0)
    case 'selection':
      if (fieldDef.selection) {
        const match = fieldDef.selection.find(([k]) => k === value)
        if (match) return match[1]
      }
      return String(value)
    case 'many2one':
      if (typeof value === 'object' && value !== null) {
        return value.name || value.displayName || value.title || String(value.id || '')
      }
      return String(value)
    case 'html':
      return String(value).replace(/<[^>]*>/g, '')
    default:
      return String(value)
  }
}

// --- Edit field components ---

function StringFieldEdit({
  value,
  onChange,
  placeholder,
  keyboardType,
  secureTextEntry,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  keyboardType?: any
  secureTextEntry?: boolean
}) {
  return (
    <TextInput
      style={st.textInput}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor="#aaa"
      keyboardType={keyboardType || 'default'}
      secureTextEntry={secureTextEntry}
      autoCapitalize="none"
    />
  )
}

function TextFieldEdit({
  value,
  onChange,
  multiline,
}: {
  value: string
  onChange: (v: string) => void
  multiline?: boolean
}) {
  return (
    <TextInput
      style={st.textArea}
      value={value || ''}
      onChangeText={onChange}
      multiline={multiline}
      numberOfLines={4}
      textAlignVertical="top"
      placeholderTextColor="#aaa"
    />
  )
}

function NumericFieldEdit({
  value,
  onChange,
  decimal,
}: {
  value: any
  onChange: (v: any) => void
  decimal: boolean
}) {
  return (
    <TextInput
      style={st.textInput}
      value={value != null ? String(value) : ''}
      onChangeText={(text) => {
        if (text === '' || text === '-') {
          onChange(text === '-' ? text : null)
          return
        }
        const parsed = decimal ? parseFloat(text) : parseInt(text, 10)
        if (!isNaN(parsed)) {
          onChange(parsed)
        }
      }}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      placeholderTextColor="#aaa"
    />
  )
}

function BooleanFieldEdit({
  value,
  onChange,
}: {
  value: any
  onChange: (v: boolean) => void
}) {
  return (
    <View style={st.switchWrap}>
      <Switch
        value={!!value}
        onValueChange={onChange}
        trackColor={{ false: '#e5e5e5', true: '#3b82f6' }}
        thumbColor={Platform.OS === 'android' ? '#fff' : undefined}
      />
    </View>
  )
}

function SelectionFieldEdit({
  value,
  selections,
  onChange,
}: {
  value: any
  selections: Array<[string, string]>
  onChange: (v: string) => void
}) {
  return (
    <View style={st.selectionWrap}>
      {selections.map(([key, label], idx) => (
        <Pressable
          key={key}
          style={[
            st.selectionItem,
            idx < selections.length - 1 && st.selectionItemBorder,
            value === key && st.selectionItemActive,
          ]}
          onPress={() => onChange(key)}
        >
          <Text style={[st.selectionText, value === key && st.selectionTextActive]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

function Many2OneFieldDisplay({ value }: { value: any }) {
  const display = typeof value === 'object' && value
    ? (value.name || value.displayName || String(value.id || ''))
    : String(value || '')

  return (
    <View style={st.readonlyWrap}>
      <Text style={st.readonlyText}>{display || '\u2014'}</Text>
    </View>
  )
}

const st = StyleSheet.create({
  readonlyWrap: {
    minHeight: 40,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  readonlyText: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  textInput: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    backgroundColor: '#fff',
    color: '#1a1a1a',
    fontSize: 15,
  },
  textArea: {
    minHeight: 88,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    backgroundColor: '#fff',
    color: '#1a1a1a',
    fontSize: 15,
  },
  switchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
  },
  selectionWrap: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  selectionItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectionItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  selectionItemActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  selectionText: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  selectionTextActive: {
    color: '#3b82f6',
    fontWeight: '500',
  },
})
