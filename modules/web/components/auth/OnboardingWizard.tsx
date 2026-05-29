/**
 * OnboardingWizard — first-run setup with white-label branding.
 *
 * Four steps with live brand preview in the side rail:
 *
 *   1. Brand     — name + logo + primary colour (drives the rest of the UI)
 *   2. Company   — company name + code + locale (timezone / currency / language)
 *   3. Admin     — first admin user credentials
 *   4. Done      — success → kick to login
 *
 * Brand details are streamed into BrandContext.preview() so the
 * preview rail updates as you type. On submit the wizard posts to
 * /api/auth/setup-admin which creates Company + active CompanyTheme +
 * admin User atomically; then BrandContext.refresh() pulls the freshly
 * persisted brand so the login screen renders fully branded.
 *
 * Replaces the legacy DatabaseSetupView and is wired into
 * bootstrap.ts as the 'app.setup' component.
 */
import React, { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import {
  Sparkles,
  Building2,
  UserCog,
  Check,
  ArrowRight,
  ArrowLeft,
  Upload,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { useAuth } from '@/core/AppContext'
import { useBrand } from '@/core/BrandContext'

// ── Reference data ──────────────────────────────────────────────────

interface TimezoneOption { name: string; label: string; utcOffset: string; region: string }
interface CurrencyOption { code: string; name: string; symbol: string }
interface LanguageOption { isoCode: string; name: string; nativeName: string }

// ── Schemas ─────────────────────────────────────────────────────────

const brandSchema = z.object({
  brandName: z.string().min(1, 'Brand name is required').max(60),
  brandLogoUrl: z.string().optional(),
  brandPrimaryColor: z.string().regex(/^\d{1,3}\s+\d{1,3}%\s+\d{1,3}%$/, 'Use HSL format: "271 76% 40%"').optional(),
})
const companySchema = z.object({
  companyName: z.string().min(1, 'Company name is required'),
  companyCode: z.string().min(2).max(20).regex(/^[A-Z0-9_-]+$/, 'Uppercase letters, digits, _ and - only'),
  timezone: z.string().default('UTC'),
  currency: z.string().default('USD'),
  language: z.string().default('en_US'),
})
const adminSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9_.-]+$/, 'Letters, digits, _ . - only'),
  email: z.string().email(),
  password: z.string().min(8, 'At least 8 characters'),
})

type BrandForm = z.infer<typeof brandSchema>
type CompanyForm = z.infer<typeof companySchema>
type AdminForm = z.infer<typeof adminSchema>

// ── Colour presets ──────────────────────────────────────────────────

const COLOUR_PRESETS: { name: string; hsl: string }[] = [
  { name: 'Violet',   hsl: '271 76% 40%' },
  { name: 'Indigo',   hsl: '243 75% 56%' },
  { name: 'Sky',      hsl: '199 89% 48%' },
  { name: 'Teal',     hsl: '173 80% 36%' },
  { name: 'Emerald',  hsl: '160 84% 35%' },
  { name: 'Amber',    hsl: '38 92% 50%' },
  { name: 'Rose',     hsl: '347 77% 50%' },
  { name: 'Slate',    hsl: '215 25% 27%' },
]

// ── Colour conversion ───────────────────────────────────────────────
//
// CompanyTheme.primaryColor is stored as an HSL triple ("271 76% 40%")
// because shadcn/ui tokens are consumed via `hsl(var(--primary))`.
// Browser <input type="color"> + designers in hex land want hex. These
// helpers bridge the two so the user can paste any hex, drop a colour
// from the system picker, or type the HSL directly — all roundtrip.

function hexToHsl(hex: string): string | null {
  const m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex.trim())
  if (!m) return null
  let h = m[1]!
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const r = parseInt(h.slice(0, 2), 16) / 255
  const g = parseInt(h.slice(2, 4), 16) / 255
  const b = parseInt(h.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let s = 0
  let hue = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: hue = (g - b) / d + (g < b ? 6 : 0); break
      case g: hue = (b - r) / d + 2; break
      case b: hue = (r - g) / d + 4; break
    }
    hue *= 60
  }
  return `${Math.round(hue)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`
}

function hslToHex(hsl: string): string | null {
  const m = /^(\d{1,3})\s+(\d{1,3})%\s+(\d{1,3})%$/.exec(hsl.trim())
  if (!m) return null
  const h = parseInt(m[1]!, 10) / 360
  const s = parseInt(m[2]!, 10) / 100
  const l = parseInt(m[3]!, 10) / 100
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  let r: number, g: number, b: number
  if (s === 0) {
    r = g = b = l
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }
  const toHex = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

// ── Step shell ──────────────────────────────────────────────────────

const STEPS = [
  { key: 'brand',   icon: Sparkles,  label: 'Brand' },
  { key: 'company', icon: Building2, label: 'Company' },
  { key: 'admin',   icon: UserCog,   label: 'Admin' },
  { key: 'done',    icon: Check,     label: 'Done' },
] as const

// ── Main ────────────────────────────────────────────────────────────

export const OnboardingWizard: React.FC = () => {
  const { setupAdmin } = useAuth()
  const { brand, preview, refresh } = useBrand()

  const [stepIndex, setStepIndex] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [timezones, setTimezones] = useState<TimezoneOption[]>([])
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([])
  const [languages, setLanguages] = useState<LanguageOption[]>([])

  // Forms — one per step keeps validation scoped and lets us cache
  // partial state when the user navigates back.
  const brandForm = useForm<BrandForm>({
    resolver: zodResolver(brandSchema),
    defaultValues: { brandName: '', brandLogoUrl: '', brandPrimaryColor: brand.primaryColor },
  })
  const companyForm = useForm<CompanyForm>({
    resolver: zodResolver(companySchema),
    defaultValues: { companyName: '', companyCode: '', timezone: 'UTC', currency: 'USD', language: 'en_US' },
  })
  const adminForm = useForm<AdminForm>({
    resolver: zodResolver(adminSchema),
    defaultValues: { firstName: 'Admin', lastName: 'User', username: '', email: '', password: '' },
  })

  // Pull reference data once — same endpoint the legacy wizard used.
  useEffect(() => {
    fetch('/api/auth/setup-data')
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => {
        if (r?.data) {
          setTimezones(r.data.timezones || [])
          setCurrencies(r.data.currencies || [])
          setLanguages(r.data.languages || [])
        }
      })
      .catch(() => {})
  }, [])

  // Mirror brand-form values into the live BrandContext preview. We do
  // this with watch() so the rail re-renders as the user types.
  const watchedBrand = brandForm.watch()
  useEffect(() => {
    preview({
      brandName: watchedBrand.brandName || brand.brandName,
      logoUrl: watchedBrand.brandLogoUrl || brand.logoUrl,
      primaryColor: watchedBrand.brandPrimaryColor || brand.primaryColor,
    })
    // We intentionally do NOT include `brand` in deps — that would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedBrand.brandName, watchedBrand.brandLogoUrl, watchedBrand.brandPrimaryColor])

  // When the user picks a company name, suggest a sensible companyCode.
  const watchedCompanyName = companyForm.watch('companyName')
  useEffect(() => {
    if (!watchedCompanyName) return
    if (companyForm.getValues('companyCode')) return
    const suggested = watchedCompanyName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 12) || 'MAIN'
    companyForm.setValue('companyCode', suggested)
  }, [watchedCompanyName, companyForm])

  // Default companyName to brandName if the user hasn't typed one.
  useEffect(() => {
    if (!companyForm.getValues('companyName') && watchedBrand.brandName) {
      companyForm.setValue('companyName', watchedBrand.brandName)
    }
  }, [watchedBrand.brandName, companyForm])

  const step = STEPS[stepIndex]!.key

  // ── Step transitions ─────────────────────────────────────────────

  const goNext = async () => {
    if (step === 'brand') {
      const ok = await brandForm.trigger()
      if (!ok) return
    }
    if (step === 'company') {
      const ok = await companyForm.trigger()
      if (!ok) return
    }
    if (step === 'admin') {
      const ok = await adminForm.trigger()
      if (!ok) return
      await submit()
      return
    }
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1))
  }

  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0))

  const submit = async () => {
    const payload = {
      ...brandForm.getValues(),
      ...companyForm.getValues(),
      ...adminForm.getValues(),
      // setupAdmin in AppContext maps `adminEmail`/`adminUsername` aliases;
      // we send the canonical names plus aliases so both paths work.
      adminEmail: adminForm.getValues('email'),
      adminUsername: adminForm.getValues('username'),
      adminPassword: adminForm.getValues('password'),
      adminFirstName: adminForm.getValues('firstName'),
      adminLastName: adminForm.getValues('lastName'),
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      await setupAdmin(payload)
      // Pull the freshly persisted brand so the login screen we redirect to
      // already shows the customer's branding.
      await refresh()
      setStepIndex(STEPS.length - 1) // done
    } catch (err: any) {
      // Defensive: backend errors sometimes arrive as { code, message }
      // objects rather than Error instances. Always render a string so
      // JSX never receives an object child.
      const raw = err?.message ?? err?.error?.message ?? err
      setSubmitError(typeof raw === 'string' ? raw : 'Setup failed')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background flex items-stretch">
      {/* Left rail — live preview */}
      <BrandPreviewRail watchedBrand={watchedBrand} stepIndex={stepIndex} />

      {/* Right — wizard pane */}
      <div className="flex-1 flex flex-col">
        <StepHeader stepIndex={stepIndex} />

        <div className="flex-1 flex items-start justify-center px-6 py-10 md:py-16">
          <div className="w-full max-w-md animate-fade-in-up">
            {submitError && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            {step === 'brand'   && <BrandStep   form={brandForm} />}
            {step === 'company' && <CompanyStep form={companyForm} timezones={timezones} currencies={currencies} languages={languages} />}
            {step === 'admin'   && <AdminStep   form={adminForm} />}
            {step === 'done'    && <DoneStep    brand={brand} />}
          </div>
        </div>

        {step !== 'done' && (
          <div className="border-t border-border/60 px-6 py-4 flex items-center justify-between bg-background/80 backdrop-blur">
            <Button variant="ghost" onClick={goBack} disabled={stepIndex === 0 || submitting}>
              <ArrowLeft className="h-4 w-4 me-1.5" /> Back
            </Button>
            <Button onClick={goNext} loading={submitting} disabled={submitting}>
              {step === 'admin' ? (submitting ? 'Setting up…' : 'Finish setup') : 'Continue'}
              {step !== 'admin' && <ArrowRight className="h-4 w-4 ms-1.5" />}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Preview rail ────────────────────────────────────────────────────

function BrandPreviewRail({ watchedBrand, stepIndex }: { watchedBrand: BrandForm; stepIndex: number }) {
  const { brand } = useBrand()
  const name = watchedBrand.brandName || brand.brandName
  const logo = watchedBrand.brandLogoUrl || brand.logoUrl
  return (
    <aside className="hidden md:flex w-[40%] max-w-[480px] flex-col bg-gradient-to-br from-primary/5 via-background to-background border-e border-border/60 p-10 relative overflow-hidden">
      <div className="absolute -top-32 -start-32 w-[400px] h-[400px] bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -end-24 w-[300px] h-[300px] bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col h-full">
        <p className="text-xs uppercase tracking-widest text-muted-foreground/70 mb-3">Live preview</p>

        {/* Mock app header */}
        <div className="rounded-2xl border border-border/60 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden">
          <div className="px-4 h-12 flex items-center gap-2.5 border-b border-border/60">
            {logo ? (
              <img src={logo} alt="" className="h-5" />
            ) : (
              <div className="w-6 h-6 rounded-md bg-primary" />
            )}
            <span className="text-sm font-semibold tracking-tight truncate">{name}</span>
            <span className="ms-auto inline-flex h-6 w-6 rounded-full bg-muted" />
          </div>
          <div className="p-4 space-y-2">
            <div className="h-3.5 rounded bg-muted/70 w-2/3" />
            <div className="h-3.5 rounded bg-muted/50 w-5/6" />
            <div className="h-3.5 rounded bg-muted/50 w-3/5" />
            <div className="flex gap-2 pt-2">
              <div className="h-7 px-3 rounded-md bg-primary text-primary-foreground text-[11px] font-medium flex items-center">Primary action</div>
              <div className="h-7 px-3 rounded-md border border-border text-[11px] flex items-center">Secondary</div>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-10 space-y-1">
          <p className="text-sm font-semibold tracking-tight">{name}</p>
          <p className="text-xs text-muted-foreground">
            {stepIndex === 0 && 'Pick a name, drop in a logo, choose a colour — this is how your team and customers will see the system.'}
            {stepIndex === 1 && "Tell us about your company and where you operate."}
            {stepIndex === 2 && 'Create the first admin account. You can invite more people once you log in.'}
            {stepIndex === 3 && 'All done. Heading to the login screen.'}
          </p>
        </div>
      </div>
    </aside>
  )
}

// ── Step header (progress) ──────────────────────────────────────────

function StepHeader({ stepIndex }: { stepIndex: number }) {
  return (
    <div className="px-6 pt-6">
      <div className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const done = i < stepIndex
          const active = i === stepIndex
          const Icon = s.icon
          return (
            <React.Fragment key={s.key}>
              <div
                className={cn(
                  'flex items-center gap-2 text-xs font-medium transition-colors',
                  done && 'text-primary',
                  active && 'text-foreground',
                  !done && !active && 'text-muted-foreground/60',
                )}
              >
                <span
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-[10px] transition-colors',
                    done && 'bg-primary text-primary-foreground',
                    active && 'bg-foreground text-background',
                    !done && !active && 'bg-muted text-muted-foreground',
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={cn('flex-1 h-px transition-colors', i < stepIndex ? 'bg-primary' : 'bg-border')} />
              )}
            </React.Fragment>
          )
        })}
      </div>
    </div>
  )
}

// ── Step: Brand ─────────────────────────────────────────────────────

function BrandStep({ form }: { form: ReturnType<typeof useForm<BrandForm>> }) {
  const { register, formState: { errors }, setValue, watch } = form
  const watchedColor = watch('brandPrimaryColor')

  const onLogoFile = (file: File | null) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => setValue('brandLogoUrl', String(e.target?.result || ''), { shouldDirty: true })
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Make it yours</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-sm">
          Set the brand your team will see in every screen — name, logo, and accent colour.
          Everything else inherits these.
        </p>
      </div>

      <div className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="brandName" className="text-sm">Brand name</Label>
          <Input {...register('brandName')} id="brandName" placeholder="Acme" autoFocus className="h-11" />
          {errors.brandName && <p className="text-xs text-destructive">{errors.brandName.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm">Logo</Label>
          <LogoDropzone value={watch('brandLogoUrl')} onChange={onLogoFile} />
        </div>

        <div className="space-y-2.5">
          <Label className="text-sm">Accent colour</Label>
          <AccentColourPicker
            value={watchedColor}
            onChange={(hsl) => setValue('brandPrimaryColor', hsl, { shouldDirty: true })}
          />
          {errors.brandPrimaryColor && <p className="text-xs text-destructive">{errors.brandPrimaryColor.message}</p>}
        </div>
      </div>
    </div>
  )
}

function LogoDropzone({ value, onChange }: { value?: string; onChange: (file: File | null) => void }) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        onChange(e.dataTransfer.files?.[0] || null)
      }}
      className="border-2 border-dashed border-border rounded-xl p-4 flex items-center gap-4 cursor-pointer hover:border-primary/60 hover:bg-muted/30 transition-all"
    >
      <Avatar className="h-12 w-12 rounded-lg">
        {value ? <AvatarImage src={value} alt="" className="object-contain" /> : null}
        <AvatarFallback className="rounded-lg bg-muted">
          <Upload className="h-4 w-4 text-muted-foreground" />
        </AvatarFallback>
      </Avatar>
      <div className="text-sm">
        <p className="font-medium">{value ? 'Replace logo' : 'Upload logo'}</p>
        <p className="text-xs text-muted-foreground">SVG, PNG or JPG — drag & drop or click</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] || null)}
      />
    </div>
  )
}

// ── Accent colour picker ────────────────────────────────────────────
//
// Three input modes that all write the same HSL value:
//   • Preset swatch — fast pick from curated palette
//   • Native colour picker — full hex spectrum via OS picker
//   • Hex text input — paste a brand-book hex code directly
//
// When the user types invalid hex / HSL we don't reject — we just
// don't update the form until the value parses. The form-level
// zod regex catches anything that slipped through on submit.

function AccentColourPicker({ value, onChange }: { value?: string; onChange: (hsl: string) => void }) {
  const currentHex = (value && hslToHex(value)) || '#7c3aed'
  const [hexDraft, setHexDraft] = useState(currentHex)

  // Keep the hex input in sync when the value is changed externally
  // (e.g. user clicked a preset swatch).
  React.useEffect(() => {
    const fromHsl = value ? hslToHex(value) : null
    if (fromHsl && fromHsl.toLowerCase() !== hexDraft.toLowerCase()) {
      setHexDraft(fromHsl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const acceptHex = (hex: string) => {
    setHexDraft(hex)
    const hsl = hexToHsl(hex)
    if (hsl) onChange(hsl)
  }

  return (
    <div className="space-y-3">
      {/* Preset swatches */}
      <div className="grid grid-cols-8 gap-2">
        {COLOUR_PRESETS.map((c) => (
          <button
            key={c.hsl}
            type="button"
            title={c.name}
            onClick={() => onChange(c.hsl)}
            className={cn(
              'aspect-square rounded-lg border-2 transition-all',
              value === c.hsl ? 'border-foreground scale-110 shadow-md' : 'border-transparent hover:scale-105',
            )}
            style={{ backgroundColor: `hsl(${c.hsl})` }}
            aria-label={`Use ${c.name}`}
          />
        ))}
      </div>

      {/* Custom picker — full spectrum + manual hex entry */}
      <div className="flex items-center gap-2 rounded-lg border border-border bg-background/60 p-1.5 ps-2">
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground/70">Custom</span>
        <label
          className="relative h-7 w-9 rounded-md border border-border overflow-hidden cursor-pointer"
          style={{ backgroundColor: currentHex }}
          title="Pick any colour"
        >
          <input
            type="color"
            value={currentHex}
            onChange={(e) => acceptHex(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer"
            aria-label="Open colour picker"
          />
        </label>
        <Input
          value={hexDraft}
          onChange={(e) => acceptHex(e.target.value)}
          placeholder="#7c3aed"
          spellCheck={false}
          className="h-7 font-mono text-xs uppercase border-0 bg-transparent focus-visible:ring-0 px-1 flex-1 min-w-0"
        />
        <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap pe-1 hidden sm:inline">
          {value || '— — —'}
        </span>
      </div>
    </div>
  )
}

// ── Step: Company ───────────────────────────────────────────────────

function CompanyStep({
  form, timezones, currencies, languages,
}: {
  form: ReturnType<typeof useForm<CompanyForm>>
  timezones: TimezoneOption[]
  currencies: CurrencyOption[]
  languages: LanguageOption[]
}) {
  const { register, setValue, watch, formState: { errors } } = form
  const tz = watch('timezone')
  const cur = watch('currency')
  const lang = watch('language')

  const fallbackTimezones = useMemo(
    () => timezones.length ? timezones : [{ name: 'UTC', label: 'UTC', utcOffset: '+00:00', region: 'Etc' }],
    [timezones],
  )
  const fallbackCurrencies = useMemo(
    () => currencies.length ? currencies : [{ code: 'USD', name: 'US Dollar', symbol: '$' }],
    [currencies],
  )
  const fallbackLanguages = useMemo(
    () => languages.length ? languages : [{ isoCode: 'en_US', name: 'English (US)', nativeName: 'English' }],
    [languages],
  )

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">About your company</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-sm">
          We'll use this for invoices, reports and anywhere a legal name needs to appear.
        </p>
      </div>

      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="companyName" className="text-sm">Company name</Label>
            <Input {...register('companyName')} id="companyName" placeholder="Acme Inc" className="h-11" />
            {errors.companyName && <p className="text-xs text-destructive">{errors.companyName.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="companyCode" className="text-sm">Code</Label>
            <Input {...register('companyCode')} id="companyCode" placeholder="ACME" className="h-11 font-mono uppercase" />
            {errors.companyCode && <p className="text-xs text-destructive">{errors.companyCode.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-sm">Timezone</Label>
            <Select value={tz} onValueChange={(v) => setValue('timezone', v)}>
              <SelectTrigger className="h-11"><SelectValue placeholder="Timezone" /></SelectTrigger>
              <SelectContent>
                {fallbackTimezones.map((t) => (
                  <SelectItem key={t.name} value={t.name}>
                    <span className="font-mono text-xs me-2 text-muted-foreground">{t.utcOffset}</span>{t.label || t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Currency</Label>
            <Select value={cur} onValueChange={(v) => setValue('currency', v)}>
              <SelectTrigger className="h-11"><SelectValue placeholder="Currency" /></SelectTrigger>
              <SelectContent>
                {fallbackCurrencies.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    <span className="font-mono text-xs me-2 text-muted-foreground">{c.symbol}</span>{c.code} — {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm">Language</Label>
          <Select value={lang} onValueChange={(v) => setValue('language', v)}>
            <SelectTrigger className="h-11"><SelectValue placeholder="Language" /></SelectTrigger>
            <SelectContent>
              {fallbackLanguages.map((l) => (
                <SelectItem key={l.isoCode} value={l.isoCode}>
                  {l.name} <span className="text-muted-foreground ms-1">({l.nativeName})</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )
}

// ── Step: Admin ─────────────────────────────────────────────────────

function AdminStep({ form }: { form: ReturnType<typeof useForm<AdminForm>> }) {
  const { register, formState: { errors } } = form
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Create your admin account</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-sm">
          This will be the first user — you'll use it to invite the rest of your team.
        </p>
      </div>

      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="firstName" className="text-sm">First name</Label>
            <Input {...register('firstName')} id="firstName" className="h-11" autoFocus />
            {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lastName" className="text-sm">Last name</Label>
            <Input {...register('lastName')} id="lastName" className="h-11" />
            {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-sm">Work email</Label>
          <Input {...register('email')} id="email" type="email" className="h-11" placeholder="you@company.com" />
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="username" className="text-sm">Username</Label>
          <Input {...register('username')} id="username" className="h-11" placeholder="admin" autoComplete="username" />
          {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-sm">Password</Label>
          <PasswordInput {...register('password')} id="password" className="h-11" placeholder="At least 8 characters" autoComplete="new-password" />
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
        </div>
      </div>
    </div>
  )
}

// ── Step: Done ──────────────────────────────────────────────────────

function DoneStep({ brand }: { brand: ReturnType<typeof useBrand>['brand'] }) {
  return (
    <div className="text-center py-12 space-y-4 animate-bounce-in">
      <div className="inline-flex w-16 h-16 rounded-2xl bg-primary/10 items-center justify-center mb-2">
        <Check className="h-8 w-8 text-primary" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">{brand.brandName} is ready</h1>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto">
        Your workspace is set up. Heading to the login screen…
      </p>
      <div className="flex justify-center pt-3">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    </div>
  )
}
