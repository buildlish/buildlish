import React from 'react'
import { FieldLabel } from './FieldLabel'
import { Rating } from '@/components/ui/rating'

interface RatingFieldProps {
  name: string
  label: string
  required?: boolean
  value?: number
  onChange?: (value: number) => void
  readonly?: boolean
  max?: number
}

export const RatingField: React.FC<RatingFieldProps> = ({
  name,
  label,
  required = false,
  value = 0,
  onChange,
  readonly = false,
  max = 5
}) => {
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <Rating
        value={value}
        onChange={(v) => onChange?.(v)}
        max={max}
        readonly={readonly}
      />
    </div>
  )
}
