import React from 'react'
import { View, TextInput, Text, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'
import { formatCurrency } from '../../../lib/formatters'

interface MoneyFieldProps {
  name: string
  label: string
  value?: number | string
  onChange?: (value: number | null) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
  currency?: string
}

export function MoneyField({
  label, value, onChange, required, readonly, placeholder, error, currency = 'USD',
}: MoneyFieldProps) {
  const displayValue = value !== null && value !== undefined ? String(value) : ''

  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        <Text style={st.readOnly}>
          {value !== null && value !== undefined ? formatCurrency(value, currency) : '—'}
        </Text>
      </View>
    )
  }

  const handleChange = (text: string) => {
    if (!onChange) return
    if (text === '' || text === '-') { onChange(null); return }
    const num = parseFloat(text)
    if (!isNaN(num)) onChange(num)
  }

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <View style={st.inputRow}>
        <Text style={st.currencyLabel}>{currency}</Text>
        <TextInput
          style={[st.input, error && st.inputError]}
          value={displayValue}
          onChangeText={handleChange}
          placeholder={placeholder || '0.00'}
          placeholderTextColor="#9ca3af"
          keyboardType="decimal-pad"
        />
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currencyLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    width: 36,
  },
  input: {
    flex: 1,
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
