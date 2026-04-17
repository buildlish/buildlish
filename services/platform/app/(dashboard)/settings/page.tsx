'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth'
import { User, Bell, Shield, Loader2 } from 'lucide-react'

export default function SettingsPage() {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
  })

  const handleSave = async () => {
    setSaving(true)
    // TODO: call profile update API
    setTimeout(() => setSaving(false), 1000)
  }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Account Settings</h1>
        <p className="text-gray-500 text-sm mt-1">Manage your profile and preferences</p>
      </div>

      {/* Profile */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
          <User size={18} className="text-gray-400" />
          <h2 className="font-semibold">Profile</h2>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 bg-brand-100 dark:bg-brand-900 rounded-full flex items-center justify-center text-brand-700 dark:text-brand-300 text-2xl font-bold">
              {(user?.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-lg">{user?.name || 'User'}</p>
              <p className="text-sm text-gray-400">{user?.email}</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Full Name</label>
            <input
              value={form.name}
              onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
              className="input"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
              className="input"
            />
          </div>

          <div className="flex justify-end">
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? <Loader2 size={16} className="animate-spin" /> : null}
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
          <Bell size={18} className="text-gray-400" />
          <h2 className="font-semibold">Notifications</h2>
        </div>
        <div className="p-6 space-y-4">
          {[
            { label: 'Email notifications for billing events', checked: true },
            { label: 'Email notifications for team changes', checked: true },
            { label: 'Weekly usage reports', checked: false },
          ].map(item => (
            <label key={item.label} className="flex items-center justify-between cursor-pointer">
              <span className="text-sm">{item.label}</span>
              <input type="checkbox" defaultChecked={item.checked} className="rounded border-gray-300" />
            </label>
          ))}
        </div>
      </div>

      {/* Security */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
          <Shield size={18} className="text-gray-400" />
          <h2 className="font-semibold">Security</h2>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Password</p>
              <p className="text-xs text-gray-400">Last changed: never</p>
            </div>
            <button className="btn-outline text-sm !py-2">Change Password</button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Two-Factor Authentication</p>
              <p className="text-xs text-gray-400">Not enabled</p>
            </div>
            <button className="btn-outline text-sm !py-2">Enable</button>
          </div>
        </div>
      </div>
    </div>
  )
}
