import React, { useState, useEffect } from 'react'
import { X, Settings2 } from 'lucide-react'
import type { Node } from '@xyflow/react'

interface NodeConfigPanelProps {
  node: Node
  onClose: () => void
  onChange: (data: any) => void
}

export function NodeConfigPanel({ node, onClose, onChange }: NodeConfigPanelProps) {
  const [label, setLabel] = useState(node.data.label as string || '')
  const [params, setParams] = useState<string>(JSON.stringify(node.data.parameters || {}, null, 2))
  const [paramsError, setParamsError] = useState('')

  useEffect(() => {
    setLabel(node.data.label as string || '')
    setParams(JSON.stringify(node.data.parameters || {}, null, 2))
    setParamsError('')
  }, [node.id])

  const handleLabelChange = (val: string) => {
    setLabel(val)
    onChange({ label: val })
  }

  const handleParamsChange = (val: string) => {
    setParams(val)
    try {
      const parsed = JSON.parse(val)
      setParamsError('')
      onChange({ parameters: parsed })
    } catch {
      setParamsError('Invalid JSON')
    }
  }

  const updateParam = (key: string, value: any) => {
    const newParams = { ...(node.data.parameters as Record<string, any> || {}), [key]: value }
    onChange({ parameters: newParams })
  }

  // Node-type specific parameter fields
  const renderTypeFields = () => {
    const nodeType = node.data.nodeType as string
    const parameters = (node.data.parameters || {}) as Record<string, any>

    switch (nodeType) {
      case 'if':
        return (
          <>
            <Field label="Field" value={parameters.field || ''} onChange={(v) => updateParam('field', v)} />
            <SelectField label="Operator" value={parameters.operator || '='} options={['=','!=','>','<','>=','<=','contains','not_contains','starts_with','ends_with','is_empty','is_not_empty','in','regex']} onChange={(v) => updateParam('operator', v)} />
            <Field label="Value" value={parameters.value || ''} onChange={(v) => updateParam('value', v)} />
          </>
        )
      case 'http_request':
        return (
          <>
            <Field label="URL" value={parameters.url || ''} onChange={(v) => updateParam('url', v)} placeholder="https://api.example.com/data" />
            <SelectField label="Method" value={parameters.method || 'GET'} options={['GET','POST','PUT','PATCH','DELETE']} onChange={(v) => updateParam('method', v)} />
          </>
        )
      case 'model_crud':
        return (
          <>
            <SelectField label="Operation" value={parameters.operation || 'read'} options={['create','read','update','delete']} onChange={(v) => updateParam('operation', v)} />
            <Field label="Model" value={parameters.model || ''} onChange={(v) => updateParam('model', v)} placeholder="e.g. users, companies" />
          </>
        )
      case 'schedule_trigger':
        return <Field label="Cron Expression" value={parameters.cron || '*/5 * * * *'} onChange={(v) => updateParam('cron', v)} />
      case 'send_email':
        return (
          <>
            <Field label="To" value={parameters.to || ''} onChange={(v) => updateParam('to', v)} placeholder="{{trigger.email}}" />
            <Field label="Subject" value={parameters.subject || ''} onChange={(v) => updateParam('subject', v)} />
          </>
        )
      case 'code':
        return (
          <div>
            <label className="block text-[11px] text-gray-400 mb-1">JavaScript Code</label>
            <textarea
              value={parameters.code || ''}
              onChange={e => updateParam('code', e.target.value)}
              className="w-full h-32 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-violet-500/50 resize-none"
              placeholder={'// Transform $input items\nreturn $input.map(item => ({\n  ...item,\n  processed: true\n}))'}
            />
          </div>
        )
      case 'filter':
        return (
          <>
            <Field label="Field" value={parameters.field || ''} onChange={(v) => updateParam('field', v)} />
            <SelectField label="Operator" value={parameters.operator || '='} options={['=','!=','>','<','contains','is_empty','is_not_empty']} onChange={(v) => updateParam('operator', v)} />
            <Field label="Value" value={parameters.value || ''} onChange={(v) => updateParam('value', v)} />
          </>
        )
      case 'set_fields':
        return (
          <div>
            <label className="block text-[11px] text-gray-400 mb-1">Fields (JSON)</label>
            <textarea
              value={JSON.stringify(parameters.fields || {}, null, 2)}
              onChange={e => { try { updateParam('fields', JSON.parse(e.target.value)) } catch {} }}
              className="w-full h-24 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-violet-500/50 resize-none"
              placeholder='{ "status": "processed" }'
            />
          </div>
        )
      case 'sort':
        return (
          <>
            <Field label="Sort By Field" value={parameters.field || ''} onChange={(v) => updateParam('field', v)} />
            <SelectField label="Direction" value={parameters.direction || 'asc'} options={['asc','desc']} onChange={(v) => updateParam('direction', v)} />
          </>
        )
      case 'wait':
        return (
          <>
            <SelectField label="Wait Type" value={parameters.waitType || 'fixed'} options={['fixed','until']} onChange={(v) => updateParam('waitType', v)} />
            <Field label="Seconds" value={parameters.seconds || '0'} onChange={(v) => updateParam('seconds', parseInt(v) || 0)} />
            <Field label="Minutes" value={parameters.minutes || '0'} onChange={(v) => updateParam('minutes', parseInt(v) || 0)} />
          </>
        )
      case 'call_workflow':
        return <Field label="Workflow Code" value={parameters.workflowCode || ''} onChange={(v) => updateParam('workflowCode', v)} placeholder="e.g. welcome_email" />
      case 'ai_agent':
        return (
          <div>
            <label className="block text-[11px] text-gray-400 mb-1">Prompt</label>
            <textarea
              value={parameters.prompt || ''}
              onChange={e => updateParam('prompt', e.target.value)}
              className="w-full h-24 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-500/50 resize-none"
              placeholder="Analyze this data and suggest next steps..."
            />
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="w-72 border-l border-white/10 bg-gray-900/95 backdrop-blur-sm flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Settings2 size={14} className="text-gray-400" />
          <span className="text-sm font-semibold text-white">Node Config</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
          <X size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Node name */}
        <div>
          <label className="block text-[11px] text-gray-400 mb-1">Name</label>
          <input
            value={label}
            onChange={e => handleLabelChange(e.target.value)}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500/50"
          />
        </div>

        {/* Node type */}
        <div>
          <label className="block text-[11px] text-gray-400 mb-1">Type</label>
          <div className="text-xs text-gray-300 bg-white/5 rounded-lg px-3 py-1.5 border border-white/10">
            {(node.data.nodeType as string || '').replace(/_/g, ' ')}
          </div>
        </div>

        {/* Type-specific fields */}
        {renderTypeFields()}

        {/* Raw JSON editor (collapsed) */}
        <details className="mt-4">
          <summary className="text-[11px] text-gray-500 cursor-pointer hover:text-gray-300">Advanced: Raw Parameters</summary>
          <textarea
            value={params}
            onChange={e => handleParamsChange(e.target.value)}
            className="w-full h-32 mt-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-violet-500/50 resize-none"
          />
          {paramsError && <p className="text-[10px] text-red-400 mt-1">{paramsError}</p>}
        </details>
      </div>
    </div>
  )
}

// ── Helper components ──

function Field({ label, value, onChange, placeholder }: { label: string; value: any; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="block text-[11px] text-gray-400 mb-1">{label}</label>
      <input
        value={String(value || '')}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
      />
    </div>
  )
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-[11px] text-gray-400 mb-1">{label}</label>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500/50"
      >
        {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
      </select>
    </div>
  )
}
