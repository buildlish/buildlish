'use client'

import { useState, useEffect } from 'react'
import type { WebNodeData } from '@/lib/api'

interface StylePanelProps {
  node: WebNodeData | null
  onChange: (patch: Partial<WebNodeData>) => void
}

const BREAKPOINTS = ['base', 'sm', 'md', 'lg', 'xl'] as const

export function StylePanel({ node, onChange }: StylePanelProps) {
  const [breakpoint, setBreakpoint] = useState<(typeof BREAKPOINTS)[number]>('base')
  const [classesText, setClassesText] = useState('')
  const [text, setText] = useState('')

  useEffect(() => {
    setClassesText(node?.classes?.join(' ') ?? '')
    setText(node?.textContent ?? '')
  }, [node?.id, node?.classes, node?.textContent])

  if (!node) {
    return (
      <div style={{ padding: 16, color: '#64748b', fontSize: 12 }}>
        Select a node from the tree to edit its styles.
      </div>
    )
  }

  const styles = (node.styles?.[breakpoint]?.default ?? {}) as Record<string, string | number>

  const setStyleProp = (prop: string, value: string) => {
    const next = { ...(node.styles ?? {}) } as Record<string, Record<string, Record<string, string | number>>>
    if (!next[breakpoint]) next[breakpoint] = { default: {} }
    if (!next[breakpoint].default) next[breakpoint].default = {}
    if (!value) delete next[breakpoint].default[prop]
    else next[breakpoint].default[prop] = value
    onChange({ styles: next })
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Section title="Node">
        <Field label="Name">
          <input
            style={inputStyle}
            value={node.name ?? ''}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="(unnamed)"
          />
        </Field>
        <Field label="Tag">
          <input
            style={inputStyle}
            value={node.tag ?? ''}
            onChange={(e) => onChange({ tag: e.target.value })}
            placeholder="div"
          />
        </Field>
        {node.nodeType === 'text' && (
          <Field label="Text">
            <textarea
              style={{ ...inputStyle, minHeight: 60, fontFamily: 'inherit' }}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => onChange({ textContent: text })}
            />
          </Field>
        )}
        <Field label="Hidden">
          <input
            type="checkbox"
            checked={!!node.hidden}
            onChange={(e) => onChange({ hidden: e.target.checked })}
          />
        </Field>
      </Section>

      <Section title="Classes (Tailwind)">
        <textarea
          style={{ ...inputStyle, minHeight: 60, fontFamily: 'ui-monospace, monospace' }}
          value={classesText}
          onChange={(e) => setClassesText(e.target.value)}
          onBlur={() => onChange({ classes: classesText.split(/\s+/).filter(Boolean) })}
          placeholder="px-6 py-8 bg-slate-900 text-white …"
        />
      </Section>

      <Section title="Inline Styles">
        <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
          {BREAKPOINTS.map((bp) => (
            <button
              key={bp}
              onClick={() => setBreakpoint(bp)}
              style={{
                ...bpBtnStyle,
                background: bp === breakpoint ? '#1e40af33' : 'transparent',
                color: bp === breakpoint ? '#dbeafe' : '#94a3b8',
              }}
            >
              {bp}
            </button>
          ))}
        </div>
        {['padding', 'margin', 'background', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'display', 'flexDirection', 'gap', 'gridTemplateColumns'].map((prop) => (
          <Field key={prop} label={prop}>
            <input
              style={inputStyle}
              value={String(styles[prop] ?? '')}
              onChange={(e) => setStyleProp(prop, e.target.value)}
              placeholder=""
            />
          </Field>
        ))}
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 style={{ margin: 0, marginBottom: 8, fontSize: 11, textTransform: 'uppercase', color: '#64748b', letterSpacing: 1 }}>
        {title}
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'grid', gridTemplateColumns: '100px 1fr', alignItems: 'center', gap: 6, fontSize: 11, color: '#94a3b8' }}>
      <span>{label}</span>
      {children}
    </label>
  )
}

const inputStyle: React.CSSProperties = {
  background: '#0f172a',
  border: '1px solid #1e293b',
  color: '#e2e8f0',
  padding: '6px 8px',
  borderRadius: 4,
  fontSize: 12,
  width: '100%',
}

const bpBtnStyle: React.CSSProperties = {
  padding: '4px 8px',
  border: '1px solid #1e293b',
  background: 'transparent',
  color: '#94a3b8',
  cursor: 'pointer',
  borderRadius: 4,
  fontSize: 11,
}
