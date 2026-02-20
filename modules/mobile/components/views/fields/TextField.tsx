import React from 'react'
import { View, TextInput, Text, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'

interface TextFieldProps {
  name: string
  label: string
  value?: string
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
  rows?: number
}

export function TextField({
  label, value, onChange, required, readonly, placeholder, error, rows = 4,
}: TextFieldProps) {
  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        <Text style={st.readOnly}>{value || '—'}</Text>
      </View>
    )
  }

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <TextInput
        style={[st.input, { minHeight: rows * 22 }, error && st.inputError]}
        value={value ?? ''}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        multiline
        numberOfLines={rows}
        textAlignVertical="top"
      />
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#fff',
  },
  inputError: { borderColor: '#ef4444' },
  readOnly: { fontSize: 15, color: '#111827', paddingVertical: 10 },
})
