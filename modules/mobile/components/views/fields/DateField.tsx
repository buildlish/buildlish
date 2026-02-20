import React, { useState } from 'react'
import { View, Text, Pressable, Platform, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'
import { Calendar } from 'lucide-react-native'
import { formatDate, formatDatetime } from '../../../lib/formatters'

// We use a text-based approach for cross-platform compatibility
// without requiring @react-native-community/datetimepicker

interface DateFieldProps {
  name: string
  label: string
  value?: string
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
  includeTime?: boolean
}

export function DateField({
  label, value, onChange, required, readonly, placeholder, error, includeTime,
}: DateFieldProps) {
  const displayValue = value
    ? (includeTime ? formatDatetime(value) : formatDate(value))
    : ''

  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        <Text style={st.readOnly}>{displayValue || '—'}</Text>
      </View>
    )
  }

  // For now, render as a formatted text input
  // TODO: integrate native date picker when @react-native-community/datetimepicker is installed
  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <Pressable style={[st.trigger, error && st.triggerError]}>
        <Calendar size={18} color="#6b7280" />
        <Text style={[st.triggerText, !displayValue && st.placeholder]}>
          {displayValue || placeholder || (includeTime ? 'Select date & time' : 'Select date')}
        </Text>
      </Pressable>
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
    gap: 8,
    backgroundColor: '#fff',
  },
  triggerError: { borderColor: '#ef4444' },
  triggerText: { fontSize: 15, color: '#111827', flex: 1 },
  placeholder: { color: '#9ca3af' },
  readOnly: { fontSize: 15, color: '#111827', paddingVertical: 10 },
})
