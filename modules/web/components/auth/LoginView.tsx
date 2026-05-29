import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { PasswordInput } from '@/components/ui/password-input'
import { cn } from '@/lib/utils'
import { AlertCircle, CheckCircle2, Cloud } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { useAuth } from '@/core/AppContext'
import { useBrand } from '@/core/BrandContext'

// ── Schemas ──

const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
})

const setupSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
})

type LoginFormData = z.infer<typeof loginSchema>
type SetupFormData = z.infer<typeof setupSchema>

// ── Props ──

interface LoginViewProps {
  onForgotPassword?: () => void
  onSignup?: () => void
  logo?: string
  title?: string
  subtitle?: string
}

// ── Shell (premium glassmorphic background) ──

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Animated gradient orbs */}
      <div className="absolute top-[-20%] start-[-10%] w-[600px] h-[600px] bg-primary/8 rounded-full blur-[120px] pointer-events-none animate-float" />
      <div className="absolute bottom-[-15%] end-[-5%] w-[500px] h-[500px] bg-chart-4/8 rounded-full blur-[100px] pointer-events-none animate-float" style={{ animationDelay: '1.5s' }} />
      <div className="absolute top-[40%] end-[20%] w-[300px] h-[300px] bg-info/5 rounded-full blur-[80px] pointer-events-none animate-float" style={{ animationDelay: '3s' }} />

      {/* Dot grid background */}
      <div className="absolute inset-0 bg-dots opacity-40 pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 w-full max-w-[420px] animate-fade-in-up">
        {children}
      </div>
    </div>
  )
}

function LogoBlock({ logo, title }: { logo?: string; title: string }) {
  // Render the brand mark. If the deployer supplied a logo URL we show
  // it; otherwise the title is the wordmark and a coloured tile stands
  // in for a graphic. Either way it's driven by BrandContext.
  return (
    <div className="flex flex-col items-center mb-8">
      {logo ? (
        <img src={logo} alt={title} className="h-10 mb-5 animate-scale-in" />
      ) : (
        <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center mb-5 shadow-lg animate-bounce-in glow-primary">
          <Cloud className="h-7 w-7 text-primary-foreground" />
        </div>
      )}
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
    </div>
  )
}

// ── Main Export ──

export const LoginView: React.FC<LoginViewProps> = ({
  onForgotPassword,
  onSignup,
  logo,
  title,
  subtitle,
}) => {
  const { login } = useAuth()
  const { brand } = useBrand()

  // Caller-supplied props win (lets a host app override per-route);
  // otherwise we read from the active CompanyTheme.
  const effectiveTitle = title ?? brand.brandName
  const effectiveLogo = logo ?? brand.logoUrl

  return (
    <AuthShell>
      <LogoBlock logo={effectiveLogo} title={effectiveTitle} />
      <LoginForm
        onLogin={login}
        onForgotPassword={onForgotPassword}
        onSignup={onSignup}
        subtitle={subtitle}
      />
      <p className="mt-8 text-center text-xs text-muted-foreground/60">
        &copy; {new Date().getFullYear()} {effectiveTitle}
      </p>
    </AuthShell>
  )
}

// ── Login Form ──

function LoginForm({
  onLogin,
  onForgotPassword,
  onSignup,
  subtitle,
}: {
  onLogin: (data: LoginFormData) => Promise<void>
  onForgotPassword?: () => void
  onSignup?: () => void
  subtitle?: string
}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useTranslation()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema)
  })

  const rememberMe = watch('rememberMe')

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setError(null)
    try {
      await onLogin(data)
    } catch (err: any) {
      setError(err.message || t('base.auth.login_failed'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      {/* Heading */}
      <div className="text-center mb-6">
        <h1 className="text-xl font-semibold tracking-tight">
          {t('base.auth.login_title')}
        </h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          {subtitle || t('base.auth.login_subtitle')}
        </p>
      </div>

      {/* Glass Card */}
      <div className="bg-card/80 backdrop-blur-xl rounded-2xl border border-border/60 shadow-lg p-6 sm:p-8 space-y-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <div className="flex items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive animate-shake">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="username" className="text-sm">{t('base.auth.username')}</Label>
            <Input
              {...register('username')}
              id="username"
              type="text"
              placeholder={t('base.auth.username_placeholder')}
              autoComplete="username"
              autoFocus
              error={!!errors.username}
              className="h-10"
            />
            {errors.username && <p className="text-xs text-destructive mt-1">{errors.username.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm">{t('base.auth.password')}</Label>
              {onForgotPassword && (
                <button type="button" className="text-xs text-muted-foreground hover:text-primary transition-colors" onClick={onForgotPassword}>
                  {t('base.auth.forgot_password')}
                </button>
              )}
            </div>
            <PasswordInput
              {...register('password')}
              id="password"
              placeholder={t('base.auth.password_placeholder')}
              autoComplete="current-password"
              className={cn('h-10', errors.password && 'border-destructive')}
            />
            {errors.password && <p className="text-xs text-destructive mt-1">{errors.password.message}</p>}
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <Checkbox
              id="rememberMe"
              checked={rememberMe}
              onCheckedChange={(checked) => setValue('rememberMe', checked === true)}
            />
            <Label htmlFor="rememberMe" className="text-sm font-normal cursor-pointer select-none">
              {t('base.auth.remember_me')}
            </Label>
          </div>

          <Button type="submit" className="w-full h-10 font-medium mt-1" loading={isLoading}>
            {isLoading ? t('base.auth.signing_in') : t('base.auth.sign_in')}
          </Button>
        </form>

        {onSignup && (
          <p className="text-center text-sm text-muted-foreground pt-1">
            {t('base.auth.no_account')}{' '}
            <button type="button" className="font-medium text-primary hover:text-primary/80 underline-offset-4 hover:underline transition-colors" onClick={onSignup}>
              {t('base.auth.sign_up')}
            </button>
          </p>
        )}
      </div>
    </>
  )
}

// ── Setup Form (First-time admin creation) ──

export function SetupForm({ onComplete }: { onComplete: () => void }) {
  const { t } = useTranslation()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<SetupFormData>({
    resolver: zodResolver(setupSchema),
    defaultValues: { firstName: 'Admin', lastName: 'User' }
  })

  const onSubmit = async (data: SetupFormData) => {
    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/auth/setup-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = await res.json()

      if (!res.ok || !result.success) {
        throw new Error(result.error?.message || t('base.auth.setup_failed'))
      }

      setSuccess(true)
      onComplete()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      {/* Heading */}
      <div className="text-center mb-6">
        <h1 className="text-xl font-semibold tracking-tight">{t('base.auth.setup_title')}</h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          {t('base.auth.setup_subtitle')}
        </p>
      </div>

      {/* Glass Card */}
      <div className="bg-card/80 backdrop-blur-xl rounded-2xl border border-border/60 shadow-lg p-6 sm:p-8">
        {success ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center animate-bounce-in">
            <div className="w-14 h-14 bg-emerald-500/10 rounded-full flex items-center justify-center glow-success">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </div>
            <p className="font-medium text-lg">{t('base.auth.setup_success')}</p>
            <p className="text-sm text-muted-foreground">{t('base.auth.setup_redirect')}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && (
              <div className="flex items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive animate-shake">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Name row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="firstName" className="text-sm">{t('base.field.first_name')}</Label>
                <Input {...register('firstName')} id="firstName" placeholder="Admin" error={!!errors.firstName} className="h-10" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lastName" className="text-sm">{t('base.field.last_name')}</Label>
                <Input {...register('lastName')} id="lastName" placeholder="User" error={!!errors.lastName} className="h-10" />
              </div>
            </div>

            {/* Username */}
            <div className="space-y-1.5">
              <Label htmlFor="setup-username" className="text-sm">{t('base.auth.username')}</Label>
              <Input {...register('username')} id="setup-username" placeholder="admin" autoFocus autoComplete="username" error={!!errors.username} className="h-10" />
              {errors.username && <p className="text-xs text-destructive mt-1">{errors.username.message}</p>}
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="setup-email" className="text-sm">{t('base.field.email')}</Label>
              <Input {...register('email')} id="setup-email" type="email" placeholder="admin@company.com" autoComplete="email" error={!!errors.email} className="h-10" />
              {errors.email && <p className="text-xs text-destructive mt-1">{errors.email.message}</p>}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <Label htmlFor="setup-password" className="text-sm">{t('base.auth.password')}</Label>
              <PasswordInput
                {...register('password')}
                id="setup-password"
                placeholder={t('base.auth.password_min_placeholder')}
                autoComplete="new-password"
                className={cn('h-10', errors.password && 'border-destructive')}
              />
              {errors.password && <p className="text-xs text-destructive mt-1">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full h-10 font-medium mt-1" loading={isLoading}>
              {isLoading ? t('base.auth.creating_account') : t('base.auth.create_admin')}
            </Button>
          </form>
        )}
      </div>
    </>
  )
}
