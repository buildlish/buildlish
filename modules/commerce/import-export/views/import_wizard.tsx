'use client'

import React from 'react'
import { Upload, ArrowRight, Check, AlertTriangle, FileText, Sparkles } from 'lucide-react'

/**
 * ImportWizardView — drag-and-drop CSV → preview → map → run.
 * 3-step modal-style flow inside the admin shell.
 */
type Step = 'upload' | 'map' | 'result'

export const ImportWizardView: React.FC = () => {
  const [step, setStep] = React.useState<Step>('upload')
  const [filename, setFilename] = React.useState('')
  const [content, setContent] = React.useState('')
  const [targetModel, setTargetModel] = React.useState('products')
  const [preview, setPreview] = React.useState<any | null>(null)
  const [mapping, setMapping] = React.useState<Record<string, string>>({})
  const [dryRun, setDryRun] = React.useState(true)
  const [upsertByField, setUpsertByField] = React.useState('code')
  const [running, setRunning] = React.useState(false)
  const [result, setResult] = React.useState<any | null>(null)

  const handleFile = async (file: File) => {
    setFilename(file.name)
    const text = await file.text()
    setContent(text)
    const res = await fetch('/api/commerce/import/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ content: text, targetModel }),
    })
    const json = await res.json()
    setPreview(json)
    setMapping(json?.suggestedMapping ?? {})
    setStep('map')
  }

  const runImport = async () => {
    setRunning(true)
    try {
      const res = await fetch('/api/commerce/import/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          filename, content, targetModel, mapping, dryRun, upsertByField,
        }),
      })
      setResult(await res.json())
      setStep('result')
    } finally { setRunning(false) }
  }

  return (
    <div className="h-full overflow-auto bg-background">
      <div className="max-w-3xl mx-auto p-6 space-y-5">
        <header className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-500" />
          <h1 className="text-[16px] font-semibold">Bulk import</h1>
          <StepDots step={step} />
        </header>

        {step === 'upload' && (
          <label className="block border-2 border-dashed border-foreground/15 rounded-xl p-10 text-center cursor-pointer hover:border-foreground/30 transition-colors">
            <Upload className="h-7 w-7 mx-auto mb-2 text-foreground/55" />
            <div className="text-[13.5px] font-semibold text-foreground/85 mb-1">Drop a CSV file or click to upload</div>
            <div className="text-[11.5px] text-foreground/55">First row should contain column headers.</div>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
            />
            <div className="mt-5 flex items-center justify-center gap-3 text-[12px]">
              <span className="text-foreground/55">Target model:</span>
              <select
                value={targetModel}
                onChange={(e) => setTargetModel(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="h-7 px-2 rounded-md bg-foreground/[0.05] border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none"
              >
                {['products', 'contacts', 'commerce_promotions', 'commerce_customer_groups', 'pricelist_items'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </label>
        )}

        {step === 'map' && preview && (
          <div className="space-y-3">
            <div className="rounded-lg border border-foreground/10 p-3 text-[12px]">
              <FileText className="inline h-3 w-3 me-1" />
              <strong>{filename}</strong> · {preview.totalRows} rows · target <code className="ms-1">{targetModel}</code>
            </div>
            <div className="rounded-lg border border-foreground/10 overflow-hidden">
              <table className="w-full text-[12px]">
                <thead className="bg-foreground/[0.04]">
                  <tr>
                    <th className="p-2 text-left font-semibold">CSV column</th>
                    <th className="p-2 text-left font-semibold">Target field</th>
                    <th className="p-2 text-left font-semibold">Sample</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.headers.map((h: string, i: number) => (
                    <tr key={h} className="border-t border-foreground/[0.06]">
                      <td className="p-2 font-mono text-foreground/70">{h}</td>
                      <td className="p-2">
                        <input
                          value={mapping[h] ?? ''}
                          onChange={(e) => setMapping((m) => ({ ...m, [h]: e.target.value }))}
                          className="w-full h-7 px-2 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent font-mono focus:outline-none"
                        />
                      </td>
                      <td className="p-2 text-foreground/55 truncate max-w-[200px]">{preview.sampleRows?.[0]?.[i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-3 text-[12px]">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />
                Dry run (validate only)
              </label>
              <span className="text-foreground/55">Upsert by:</span>
              <input
                value={upsertByField}
                onChange={(e) => setUpsertByField(e.target.value)}
                className="h-7 px-2 w-32 rounded-md bg-foreground/[0.05] font-mono focus:outline-none"
              />
              <button
                type="button"
                disabled={running}
                onClick={runImport}
                className="ms-auto h-9 px-4 rounded-md text-[12.5px] font-medium text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                style={{ background: '#7C3AED' }}
              >
                {running ? 'Importing…' : <>Run import <ArrowRight className="h-3 w-3" /></>}
              </button>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-3">
            <div className={['rounded-lg p-4 flex items-start gap-3 border',
              result.ok ? 'border-emerald-500/30 bg-emerald-500/[0.06]' : 'border-red-500/30 bg-red-500/[0.06]',
            ].join(' ')}>
              {result.ok ? <Check className="h-4 w-4 text-emerald-600 mt-0.5" /> : <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5" />}
              <div className="text-[12.5px]">
                <div className="font-semibold">{result.ok ? 'Import complete' : 'Import failed'}</div>
                <div>{result.job?.successRows ?? 0} ok · {result.job?.failedRows ?? 0} failed · {result.job?.processedRows ?? 0} total</div>
              </div>
            </div>
            {Array.isArray(result.job?.errors) && result.job.errors.length > 0 && (
              <details className="rounded-lg border border-foreground/10 p-3">
                <summary className="text-[12.5px] font-semibold cursor-pointer">Errors ({result.job.errors.length})</summary>
                <ul className="mt-2 space-y-1 text-[11.5px] font-mono">
                  {result.job.errors.slice(0, 20).map((e: any, i: number) => (
                    <li key={i}>Row {e.row}: {e.error}</li>
                  ))}
                </ul>
              </details>
            )}
            <button
              type="button"
              onClick={() => { setStep('upload'); setPreview(null); setResult(null) }}
              className="h-8 px-3 rounded-md text-[12px] text-foreground/65 hover:text-foreground hover:bg-foreground/[0.04]"
            >
              Start over
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const StepDots: React.FC<{ step: Step }> = ({ step }) => (
  <div className="flex items-center gap-1 ms-3">
    {(['upload', 'map', 'result'] as Step[]).map((s) => (
      <span key={s} className={`h-1.5 w-5 rounded-full ${s === step ? 'bg-foreground' : 'bg-foreground/15'}`} />
    ))}
  </div>
)

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
