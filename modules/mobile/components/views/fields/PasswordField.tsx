import React, { useState } from 'react'
import { View, TextInput, Pressable, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'
import { Eye, EyeOff } from 'lucide-react-native'

interface PasswordFieldProps {
  name: string
  label: string
  value?: string
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
}

export function PasswordField({
  label, value, onChange, required, readonly, placeholder, error,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <View style={[st.inputRow, error && st.inputError]}>
        <TextInput
          style={st.input}
          value={value ?? ''}
          onChangeText={onChange}
          placeholder={placeholder || 'Enter password'}
          placeholderTextColor="#9ca3af"
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!readonly}
        />
        <Pressable style={st.toggle} onPress={() => setVisible(!visible)}>
          {visible
            ? <EyeOff size={20} color="#6b7280" />
            : <Eye size={20} color="#6b7280" />
          }
        </Pressable>
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  inputError: { borderColor: '#ef4444' },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#111827',
  },
  toggle: { paddingHorizontal: 10 },
})
