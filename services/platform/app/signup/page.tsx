'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Cloud, Loader2, CheckCircle2 } from 'lucide-react'
import { useAuth, apiFetch } from '@/lib/auth'

export default function SignupPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" /></div>}>
      <SignupPage />
    </Suspense>
  )
}

function SignupPage() {
  const router = useRouter()
  const params = useSearchParams()
  const planCode = params.get('plan')
  const { setAuth } = useAuth()

  const [form, setForm] = useState({
    name: '', email: '', password: '', companyName: '', tenantCode: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [codeStatus, setCodeStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [success, setSuccess] = useState<{ loginUrl: string; tenantCode: string } | null>(null)

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  // Auto-generate tenant code from company name
  const handleCompanyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setForm(prev => ({
      ...prev,
      companyName: val,
      tenantCode: prev.tenantCode || val.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').slice(0, 30),
    }))
  }

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
    setForm(prev => ({ ...prev, tenantCode: raw }))
    setCodeStatus('idle')

    if (raw.length >= 3) {
      setCodeStatus('checking')
      fetch(`/api/signup/check-code/${raw}`)
        .then(r => r.json())
        .then(d => setCodeStatus(d.available ? 'available' : 'taken'))
        .catch(() => setCodeStatus('idle'))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const payload: any = { ...form }
      if (planCode) payload.planCode = planCode

      const data = await apiFetch('/api/signup', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      if (data.success) {
        setSuccess({
          loginUrl: data.data.loginUrl,
          tenantCode: data.data.tenantCode,
        })

        // If we get a token back, auto-login
        if (data.data.token) {
          setAuth(data.data.token, { id: '', name: form.name, email: form.email })
          router.push('/dashboard')
        }
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <CheckCircle2 size={64} className="text-green-500 mx-auto mb-6" />
          <h1 className="text-2xl font-bold mb-2">Workspace Created!</h1>
          <p className="text-gray-500 mb-6">
            Your workspace <strong>{success.tenantCode}</strong> is ready. You can now log in and start building.
          </p>
          <div className="bg-gray-100 dark:bg-gray-800 rounded-lg px-4 py-3 font-mono text-sm mb-6">
            {success.loginUrl}
          </div>
          <div className="flex gap-3 justify-center">
            <a href={success.loginUrl} className="btn-primary">Go to Workspace</a>
            <Link href="/dashboard" className="btn-outline">Dashboard</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center">
              <Cloud size={22} className="text-white" />
            </div>
          </Link>
          <h1 className="text-2xl font-bold mb-2">Create your workspace</h1>
          <p className="text-gray-500 text-sm">14-day free trial. No credit card required.</p>
          {planCode && (
            <span className="inline-flex items-center gap-1.5 bg-brand-50 dark:bg-brand-950 text-brand-700 text-xs font-medium px-3 py-1 rounded-full mt-3">
              {planCode.charAt(0).toUpperCase() + planCode.slice(1)} plan
            </span>
          )}
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium mb-1.5">Full Name</label>
            <input value={form.name} onChange={set('name')} required className="input" placeholder="John Doe" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Work Email</label>
            <input type="email" value={form.email} onChange={set('email')} required className="input" placeholder="john@company.com" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Password</label>
            <input type="password" value={form.password} onChange={set('password')} required minLength={8} className="input" placeholder="At least 8 characters" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Company Name</label>
            <input value={form.companyName} onChange={handleCompanyChange} required className="input" placeholder="Acme Inc." />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Workspace URL</label>
            <div className="relative">
              <input
                value={form.tenantCode}
                onChange={handleCodeChange}
                required minLength={3} maxLength={50}
                className="input pr-10 font-mono"
                placeholder="my-company"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-lg">
                {codeStatus === 'checking' && <Loader2 size={16} className="animate-spin text-gray-400" />}
                {codeStatus === 'available' && <span className="text-green-500">&#10003;</span>}
                {codeStatus === 'taken' && <span className="text-red-500">&#10007;</span>}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {form.tenantCode ? `${form.tenantCode}.buildlish.com` : 'your-code.buildlish.com'}
            </p>
          </div>

          <button type="submit" disabled={loading || codeStatus === 'taken'} className="btn-primary w-full !py-3">
            {loading ? <><Loader2 size={16} className="animate-spin" /> Creating workspace...</> : 'Create Workspace'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-400 mt-6">
          Already have an account? <Link href="/login" className="text-brand-600 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
