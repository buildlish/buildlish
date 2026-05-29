/**
 * Quick Contact wizard — concrete example of defineWizard().
 *
 * Three steps mixing auto-form (steps 1, 3) with a fully custom React
 * step (step 2). Submit posts to the generic /api/data endpoint.
 *
 * Open from anywhere:
 *   import { quickContactWizard } from '@/extensions/quickContact'
 *   <Button onClick={() => quickContactWizard.open()}>New contact</Button>
 *
 *   // Or via the universal SDK:
 *   import { Overlay } from '@/core/define-sdk'
 *   Overlay.open('quick-contact')
 */
import React from 'react'
import { Sparkles, Phone, Mail } from 'lucide-react'
import { defineWizard } from '@/core/define-sdk'
import type { WizardStepProps } from '@/core/define-sdk'
import { toast } from 'sonner'

interface ContactData {
  name?: string
  email?: string
  phone?: string
  category?: string
  notes?: string
  source?: 'manual' | 'import' | 'referral'
}

// ── Custom step (step 2) — full React control ─────────────────────────

const HowDidYouMeetStep: React.FC<WizardStepProps<ContactData>> = ({ data, setData }) => {
  const choices: Array<{ value: ContactData['source']; label: string; description: string }> = [
    { value: 'manual',   label: 'Direct outreach',   description: 'Email, phone or in-person' },
    { value: 'referral', label: 'Referral',          description: 'Someone introduced them' },
    { value: 'import',   label: 'Imported / CSV',    description: 'Bulk import from elsewhere' },
  ]
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {choices.map((c) => {
        const selected = data.source === c.value
        return (
          <button
            key={c.value}
            type="button"
            onClick={() => setData({ source: c.value })}
            className={
              'rounded-lg border p-3 text-start transition-all ' +
              (selected
                ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                : 'border-border hover:border-foreground/30 hover:bg-muted/40')
            }
          >
            <p className="text-sm font-medium">{c.label}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{c.description}</p>
          </button>
        )
      })}
    </div>
  )
}

// ── The wizard itself ─────────────────────────────────────────────────

export const quickContactWizard = defineWizard<ContactData, { id: string }>({
  id: 'quick-contact',
  title: 'Quick contact',
  description: 'Capture the essentials in under 30 seconds.',
  icon: 'user-plus',
  size: 'md',
  steps: [
    {
      id: 'basics',
      title: 'Who is this?',
      description: 'Just the name and one way to reach them.',
      model: 'contacts',
      fields: {
        name:  { type: 'string', string: 'Name',  required: true, placeholder: 'Acme Industries' },
        email: { type: 'email',  string: 'Email', placeholder: 'hello@acme.com' },
        phone: { type: 'phone',  string: 'Phone' },
      },
      groups: [
        { string: 'Identity', columns: 1, fields: ['name'] },
        { string: 'Reach',    columns: 2, fields: ['email', 'phone'] },
      ],
      validate: (data) => {
        if (!data.email && !data.phone) return 'Add at least an email or a phone number.'
        return null
      },
    },
    {
      id: 'source',
      title: 'How did you meet?',
      description: 'We tag the contact so reports stay clean.',
      render: HowDidYouMeetStep,
      validate: (data) => (data.source ? null : 'Pick one to continue.'),
    },
    {
      id: 'notes',
      title: 'Anything to remember?',
      description: 'Optional. Add what context will matter later.',
      model: 'contacts',
      fields: {
        category: {
          type: 'selection',
          string: 'Category',
          selection: [['customer','Customer'], ['vendor','Vendor'], ['lead','Lead']],
        },
        notes: { type: 'text', string: 'Notes', rows: 4 },
      },
      nextLabel: 'Save contact',
    },
  ],
  onComplete: async (data) => {
    // POST through the generic data endpoint. Token comes from the
    // wizard runtime's React tree via fetch (cookies on same-origin).
    const res = await fetch('/api/data/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        phone: data.phone,
        category: data.category,
        notes: data.notes,
        metadata: { source: data.source },
      }),
      credentials: 'same-origin',
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || 'Failed to create contact')
    }
    const body = await res.json()
    const id = body?.data?.id || body?.id
    toast.success('Contact created', { icon: <Sparkles className="h-4 w-4" /> })
    return { id }
  },
})

// Tiny "see what you can do" hint — show in the toast when phone-only.
export const _exampleIcons = { Phone, Mail }
