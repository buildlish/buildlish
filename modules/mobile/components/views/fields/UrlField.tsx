import React from 'react'
import { View, TextInput, Text, Pressable, Linking, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'
import { ExternalLink } from 'lucide-react-native'

interface UrlFieldProps {
  name: string
  label: string
  value?: string
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
}

export function UrlField({
  label, value, onChange, required, readonly, placeholder, error,
}: UrlFieldProps) {
  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        {value ? (
          <Pressable style={st.linkRow} onPress={() => Linking.openURL(value)}>
            <Text style={st.link} numberOfLines={1}>{value}</Text>
            <ExternalLink size={14} color="#3b82f6" />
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
      <View style={st.inputRow}>
        <TextInput
          style={[st.input, error && st.inputError]}
          value={value ?? ''}
          onChangeText={onChange}
          placeholder={placeholder || 'https://example.com'}
          placeholderTextColor="#9ca3af"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {value ? (
          <Pressable style={st.openBtn} onPress={() => Linking.openURL(value)}>
            <ExternalLink size={18} color="#3b82f6" />
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  openBtn: { padding: 8 },
  readOnly: { fontSize: 15, color: '#111827', paddingVertical: 10 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
  link: { fontSize: 15, color: '#3b82f6', flex: 1 },
})
