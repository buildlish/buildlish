/**
 * StatusBadge — single primitive every status pill in the console uses.
 *
 * Maps a canonical status string (matching enums in modules/platform
 * models) to a hue, a label, and a "pulse" hint when the status is
 * in-flight. Keeping the mapping here means a status rename in the
 * model is one edit, not a sweep.
 */
import type { CSSProperties } from 'react'

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'muted'

interface StatusMeta {
  tone: Tone
  label: string
  pulse?: boolean
}

const STATUS: Record<string, StatusMeta> = {
  // environments
  provisioning: { tone: 'info', label: 'Provisioning', pulse: true },
  running:      { tone: 'success', label: 'Running' },
  stopped:      { tone: 'muted', label: 'Stopped' },
  sleeping:     { tone: 'muted', label: 'Sleeping' },
  failed:       { tone: 'danger', label: 'Failed' },
  deleting:     { tone: 'warning', label: 'Deleting', pulse: true },
  // deployments
  queued:       { tone: 'muted', label: 'Queued', pulse: true },
  building:     { tone: 'info', label: 'Building', pulse: true },
  migrating:    { tone: 'info', label: 'Migrating', pulse: true },
  rolling_out:  { tone: 'info', label: 'Rolling out', pulse: true },
  succeeded:    { tone: 'success', label: 'Succeeded' },
  cancelled:    { tone: 'muted', label: 'Cancelled' },
  superseded:   { tone: 'muted', label: 'Superseded' },
  // workspace / member / api key / billing
  active:       { tone: 'success', label: 'Active' },
  suspended:    { tone: 'warning', label: 'Suspended' },
  archived:     { tone: 'muted', label: 'Archived' },
  revoked:      { tone: 'danger', label: 'Revoked' },
  expired:      { tone: 'muted', label: 'Expired' },
  pending:      { tone: 'warning', label: 'Pending' },
  verifying:    { tone: 'info', label: 'Verifying', pulse: true },
  accepted:     { tone: 'success', label: 'Accepted' },
  trialing:     { tone: 'info', label: 'Trialing' },
  past_due:     { tone: 'danger', label: 'Past due' },
  canceled:     { tone: 'muted', label: 'Canceled' },
  paused:       { tone: 'muted', label: 'Paused' },
  incomplete:   { tone: 'warning', label: 'Incomplete' },
}

const TONE_STYLE: Record<Tone, CSSProperties> = {
  success: { color: 'var(--status-success)', background: 'var(--status-success-bg)' },
  warning: { color: 'var(--status-warning)', background: 'var(--status-warning-bg)' },
  danger:  { color: 'var(--status-danger)',  background: 'var(--status-danger-bg)'  },
  info:    { color: 'var(--status-info)',    background: 'var(--status-info-bg)'    },
  muted:   { color: 'var(--status-muted)',   background: 'var(--status-muted-bg)'   },
}

export function StatusBadge({ status, size = 'sm' }: { status: string; size?: 'sm' | 'md' }) {
  const meta = STATUS[status] ?? { tone: 'muted' as Tone, label: status }
  const h = size === 'sm' ? 'h-5 px-2 text-[11px]' : 'h-6 px-2.5 text-xs'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${h}`}
      style={TONE_STYLE[meta.tone]}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${meta.pulse ? 'status-pulse' : ''}`}
        style={{ backgroundColor: 'currentColor' }}
      />
      {meta.label}
    </span>
  )
}
