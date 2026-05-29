'use client'

interface TopBarProps {
  pagePath: string
  busy: boolean
  onRefresh: () => void
  onPublish: () => void
}

export function TopBar({ pagePath, busy, onRefresh, onPublish }: TopBarProps) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        background: '#0b1220',
        borderBottom: '1px solid #1e293b',
        fontSize: 13,
      }}
    >
      <strong style={{ color: '#f8fafc' }}>Studio</strong>
      <span style={{ color: '#64748b' }}>·</span>
      <code style={{ color: '#94a3b8' }}>{pagePath}</code>
      <div style={{ flex: 1 }} />
      <button
        onClick={onRefresh}
        disabled={busy}
        style={ghostBtnStyle}
      >
        Refresh
      </button>
      <button
        onClick={onPublish}
        disabled={busy}
        style={primaryBtnStyle}
      >
        Publish
      </button>
    </header>
  )
}

const ghostBtnStyle: React.CSSProperties = {
  background: 'transparent',
  color: '#cbd5e1',
  border: '1px solid #334155',
  padding: '6px 12px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 12,
}

const primaryBtnStyle: React.CSSProperties = {
  background: '#3b82f6',
  color: '#f8fafc',
  border: 'none',
  padding: '6px 14px',
  borderRadius: 6,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 12,
}
