'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, ArrowRight, Sparkles, Palette, Package,
  Loader2, Check,
} from 'lucide-react'
import { apiFetch } from '@/lib/auth'

type Method = 'choose' | 'ai' | 'maker' | 'modules'

export default function NewProjectPageWrapper() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-full"><Loader2 className="animate-spin" /></div>}>
      <NewProjectPage />
    </Suspense>
  )
}

function NewProjectPage() {
  const router = useRouter()
  const params = useSearchParams()
  const initialMethod = (params.get('method') as Method) || 'choose'

  const [step, setStep] = useState<'method' | 'details' | 'creating'>(initialMethod === 'choose' ? 'method' : 'details')
  const [method, setMethod] = useState<Method>(initialMethod)
  const [form, setForm] = useState({
    name: '', code: '', companyName: '',
  })
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setForm(prev => ({
      ...prev,
      name: val,
      code: val.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').slice(0, 30),
    }))
  }

  const handleCreate = async () => {
    setError('')
    setCreating(true)
    setStep('creating')

    try {
      await apiFetch('/api/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Owner',
          email: `admin@${form.code}.buildlish.com`,
          password: 'changeme123',
          companyName: form.companyName || form.name,
          tenantCode: form.code,
        }),
      })

      // Redirect to the project page
      router.push('/projects')
    } catch (err: any) {
      setError(err.message)
      setStep('details')
    } finally {
      setCreating(false)
    }
  }

  const methods = [
    {
      id: 'ai' as Method,
      icon: Sparkles,
      title: 'AI Builder',
      desc: 'Describe your app in plain language and let AI generate models, views, and workflows.',
      gradient: 'from-brand-600 to-purple-600',
    },
    {
      id: 'maker' as Method,
      icon: Palette,
      title: 'Visual Maker',
      desc: 'Drag-and-drop builder. Create custom models, forms, and reports visually.',
      gradient: 'from-emerald-600 to-teal-600',
    },
    {
      id: 'modules' as Method,
      icon: Package,
      title: 'Pre-built Modules',
      desc: 'Start with CRM, Sales, Inventory, HR, or other ready-made modules.',
      gradient: 'from-amber-500 to-orange-600',
    },
  ]

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <Link href="/projects" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 mb-6">
        <ArrowLeft size={16} /> Back to Projects
      </Link>

      <h1 className="text-2xl font-bold mb-8">Create a New Project</h1>

      {/* Step 1: Choose method */}
      {step === 'method' && (
        <div className="space-y-4">
          <p className="text-gray-500 mb-6">How would you like to build your project?</p>
          {methods.map(m => (
            <button
              key={m.id}
              onClick={() => { setMethod(m.id); setStep('details') }}
              className="w-full flex items-center gap-5 p-5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl hover:border-brand-300 dark:hover:border-brand-700 transition-colors text-left group"
            >
              <div className={`w-14 h-14 bg-gradient-to-br ${m.gradient} rounded-xl flex items-center justify-center shrink-0`}>
                <m.icon size={24} className="text-white" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg group-hover:text-brand-600 transition-colors">{m.title}</h3>
                <p className="text-sm text-gray-500 mt-0.5">{m.desc}</p>
              </div>
              <ArrowRight size={20} className="text-gray-300 group-hover:text-brand-500 transition-colors" />
            </button>
          ))}
        </div>
      )}

      {/* Step 2: Project details */}
      {step === 'details' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => setStep('method')} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md">
              <ArrowLeft size={18} />
            </button>
            <div>
              <p className="text-sm text-gray-400">Step 2 of 2</p>
              <h2 className="font-semibold">Project Details</h2>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-6 space-y-5">
            <div>
              <label className="block text-sm font-medium mb-1.5">Project Name</label>
              <input value={form.name} onChange={handleNameChange} required className="input" placeholder="My Awesome CRM" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Project Code</label>
              <input
                value={form.code}
                onChange={e => setForm(prev => ({ ...prev, code: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                required className="input font-mono"
                placeholder="my-crm"
              />
              <p className="text-xs text-gray-400 mt-1">{form.code || 'your-code'}.buildlish.com</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Company Name <span className="text-gray-400 font-normal">(optional)</span></label>
              <input value={form.companyName} onChange={set('companyName')} className="input" placeholder="Acme Inc." />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button onClick={() => setStep('method')} className="btn-outline">Back</button>
            <button
              onClick={handleCreate}
              disabled={!form.name || !form.code || form.code.length < 3}
              className="btn-primary"
            >
              Create Project <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Creating */}
      {step === 'creating' && (
        <div className="text-center py-16">
          <Loader2 size={48} className="animate-spin text-brand-500 mx-auto mb-6" />
          <h2 className="text-xl font-semibold mb-2">Creating your project...</h2>
          <p className="text-gray-500">Setting up database, seeding modules, and configuring workspace.</p>
          <div className="mt-8 max-w-sm mx-auto space-y-3">
            {['Creating database', 'Setting up schema', 'Seeding modules', 'Creating admin user'].map((step, i) => (
              <div key={step} className="flex items-center gap-3 text-sm">
                {creating ? (
                  <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Check size={16} className="text-green-500" />
                )}
                <span className="text-gray-500">{step}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
