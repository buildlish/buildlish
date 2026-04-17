import React, { useState, useEffect } from 'react'
import { FieldLabel } from './FieldLabel'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface DurationFieldProps {
  name: string
  label: string
  required?: boolean
  value?: number | string
  onChange?: (value: number) => void
  readonly?: boolean
  help?: string
  /** Show seconds input (default: false) */
  showSeconds?: boolean
}

function parseDuration(val: number | string | undefined): { hours: number; minutes: number; seconds: number } {
  if (!val && val !== 0) return { hours: 0, minutes: 0, seconds: 0 }

  let totalSeconds: number
  if (typeof val === 'string') {
    // Parse HH:MM:SS or HH:MM format
    const parts = val.split(':').map(Number)
    if (parts.length >= 3) {
      totalSeconds = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0)
    } else if (parts.length === 2) {
      totalSeconds = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60
    } else {
      totalSeconds = Number(val) || 0
    }
  } else {
    totalSeconds = val
  }

  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return { hours, minutes, seconds }
}

function formatDuration(totalSeconds: number, showSec: boolean): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60

  const pad = (n: number) => String(n).padStart(2, '0')
  if (showSec) return `${pad(h)}:${pad(m)}:${pad(s)}`
  return `${pad(h)}:${pad(m)}`
}

function humanDuration(totalSeconds: number): string {
  if (!totalSeconds) return '0m'
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const parts: string[] = []
  if (h > 0) parts.push(`${h}h`)
  if (m > 0) parts.push(`${m}m`)
  if (parts.length === 0) parts.push(`${totalSeconds}s`)
  return parts.join(' ')
}

export const DurationField: React.FC<DurationFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  help,
  showSeconds = false,
}) => {
  const parsed = parseDuration(value)
  const [hours, setHours] = useState(String(parsed.hours))
  const [minutes, setMinutes] = useState(String(parsed.minutes))
  const [seconds, setSeconds] = useState(String(parsed.seconds))

  useEffect(() => {
    const p = parseDuration(value)
    setHours(String(p.hours))
    setMinutes(String(p.minutes))
    setSeconds(String(p.seconds))
  }, [value])

  const emitChange = (h: string, m: string, s: string) => {
    const totalSeconds = (parseInt(h) || 0) * 3600 + (parseInt(m) || 0) * 60 + (parseInt(s) || 0)
    onChange?.(totalSeconds)
  }

  if (readonly) {
    const totalSeconds = typeof value === 'number' ? value : (parseDuration(value).hours * 3600 + parseDuration(value).minutes * 60 + parseDuration(value).seconds)
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-2">
          <span className="font-mono">{formatDuration(totalSeconds, showSeconds)}</span>
          <span className="text-xs text-muted-foreground">({humanDuration(totalSeconds)})</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="flex items-center gap-1">
        <div className="flex-1">
          <Input
            type="number"
            min={0}
            value={hours}
            onChange={(e) => { setHours(e.target.value); emitChange(e.target.value, minutes, seconds) }}
            className="text-center font-mono h-9"
            placeholder="HH"
          />
          <span className="text-[10px] text-muted-foreground text-center block mt-0.5">hrs</span>
        </div>
        <span className="text-lg font-mono text-muted-foreground pb-4">:</span>
        <div className="flex-1">
          <Input
            type="number"
            min={0}
            max={59}
            value={minutes}
            onChange={(e) => { setMinutes(e.target.value); emitChange(hours, e.target.value, seconds) }}
            className="text-center font-mono h-9"
            placeholder="MM"
          />
          <span className="text-[10px] text-muted-foreground text-center block mt-0.5">min</span>
        </div>
        {showSeconds && (
          <>
            <span className="text-lg font-mono text-muted-foreground pb-4">:</span>
            <div className="flex-1">
              <Input
                type="number"
                min={0}
                max={59}
                value={seconds}
                onChange={(e) => { setSeconds(e.target.value); emitChange(hours, minutes, e.target.value) }}
                className="text-center font-mono h-9"
                placeholder="SS"
              />
              <span className="text-[10px] text-muted-foreground text-center block mt-0.5">sec</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
