import React from 'react'
import { View, TextInput, Text, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'

interface NumberFieldProps {
  name: string
  label: string
  value?: number | string
  onChange?: (value: number | null) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
  type?: 'integer' | 'float' | 'decimal' | 'monetary'
}

export function NumberField({
  label, value, onChange, required, readonly, placeholder, error, type = 'float',
}: NumberFieldProps) {
  const displayValue = value !== null && value !== undefined ? String(value) : ''

  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        <Text style={st.readOnly}>{displayValue || '—'}</Text>
      </View>
    )
  }

  const handleChange = (text: string) => {
    if (!onChange) return
    if (text === '' || text === '-') {
      onChange(null)
      return
    }
    const num = type === 'integer' ? parseInt(text, 10) : parseFloat(text)
    if (!isNaN(num)) onChange(num)
  }

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <TextInput
        style={[st.input, error && st.inputError]}
        value={displayValue}
        onChangeText={handleChange}
        placeholder={placeholder || '0'}
        placeholderTextColor="#9ca3af"
        keyboardType={type === 'integer' ? 'number-pad' : 'decimal-pad'}
      />
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#fff',
  },
  inputError: { borderColor: '#ef4444' },
  readOnly: { fontSize: 15, color: '#111827', paddingVertical: 10 },
})
