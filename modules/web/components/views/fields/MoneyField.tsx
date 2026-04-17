import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface MoneyFieldProps {
  name: string
  label: string
  required?: boolean
  value?: number
  currency?: string
  onChange?: (value: number) => void
  onCurrencyChange?: (currency: string) => void
  placeholder?: string
  readonly?: boolean
  currencies?: string[]
}

const DEFAULT_CURRENCIES = ['USD', 'EUR', 'GBP', 'SAR', 'AED', 'INR', 'JPY', 'CNY']

export const MoneyField: React.FC<MoneyFieldProps> = ({
  name,
  label,
  required = false,
  value,
  currency = 'USD',
  onChange,
  onCurrencyChange,
  placeholder,
  readonly = false,
  currencies = DEFAULT_CURRENCIES,
  help,
}) => {
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="flex gap-2">
        {onCurrencyChange && (
          <Select
            value={currency}
            onValueChange={(val) => onCurrencyChange(val)}
            disabled={readonly}
          >
            <SelectTrigger className="w-[90px] shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {currencies.map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Input
          id={name}
          name={name}
          type="number"
          value={value}
          onChange={e => onChange?.(parseFloat(e.target.value))}
          required={required}
          placeholder={placeholder || '0.00'}
          readOnly={readonly}
          disabled={readonly}
          step="0.01"
          min="0"
          className="flex-1"
        />
      </div>
    </div>
  )
}
