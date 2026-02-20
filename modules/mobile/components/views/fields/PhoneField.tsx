import React from 'react'
import { View, TextInput, Text, Pressable, Linking, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'

interface PhoneFieldProps {
  name: string
  label: string
  value?: string
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
}

export function PhoneField({
  label, value, onChange, required, readonly, placeholder, error,
}: PhoneFieldProps) {
  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        {value ? (
          <Pressable onPress={() => Linking.openURL(`tel:${value}`)}>
            <Text style={st.link}>{value}</Text>
          </Pressable>
        ) : (
          <Text style={st.readOnly}>—</Text>
        )}
      </View>
    )
  }

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <TextInput
        style={[st.input, error && st.inputError]}
        value={value ?? ''}
        onChangeText={onChange}
        placeholder={placeholder || '+1 (555) 123-4567'}
        placeholderTextColor="#9ca3af"
        keyboardType="phone-pad"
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
  link: { fontSize: 15, color: '#3b82f6', paddingVertical: 10 },
})
