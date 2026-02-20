import React from 'react'
import { Label } from '@/components/ui/label'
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
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
      <Rating
        value={value}
        onChange={(v) => onChange?.(v)}
        max={max}
        readonly={readonly}
      />
    </div>
  )
}
