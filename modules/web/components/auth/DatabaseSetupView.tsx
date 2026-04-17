import React, { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import { Loader2, Building2, UserCog, Settings, Check, AlertCircle } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { useAuth } from '@/core/AppContext'

interface TimezoneOption { name: string; label: string; utcOffset: string; region: string }
interface CurrencyOption { code: string; name: string; symbol: string; symbolPosition: string }
interface LanguageOption { isoCode: string; name: string; nativeName: string; direction: string }

const setupSchema = z.object({
  companyName: z.string().min(1, 'Company name is required'),
  companyCode: z.string().min(1, 'Company code is required'),

  adminEmail: z.string().email('Invalid email address'),
  adminUsername: z.string().min(3, 'Username must be at least 3 characters'),
  adminPassword: z.string().min(8, 'Password must be at least 8 characters'),
  adminFirstName: z.string().min(1, 'First name is required'),
  adminLastName: z.string().min(1, 'Last name is required'),

  timezone: z.string().default('UTC'),
  currency: z.string().default('USD'),
  language: z.string().default('en_US'),

  enableDemo: z.boolean().default(false),
  enableMultiTenant: z.boolean().default(true),
  enableAudit: z.boolean().default(true)
})

type SetupFormData = z.infer<typeof setupSchema>

const STEPS = [
  { icon: Building2, label: 'base.setup.step_company' },
  { icon: UserCog, label: 'base.setup.step_admin' },
  { icon: Settings, label: 'base.setup.step_settings' },
]

export const DatabaseSetupView: React.FC = () => {
  const [step, setStep] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [timezones, setTimezones] = useState<TimezoneOption[]>([])
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([])
  const [languages, setLanguages] = useState<LanguageOption[]>([])

  const { t } = useTranslation()
  const { setupAdmin } = useAuth()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    trigger
  } = useForm<SetupFormData>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      timezone: 'UTC',
      currency: 'USD',
      language: 'en_US',
      enableMultiTenant: true,
      enableAudit: true
    }
  })

  // Fetch reference data for dropdowns
  useEffect(() => {
    fetch('/api/auth/setup-data')
      .then(res => res.ok ? res.json() : null)
      .then(result => {
        if (result?.data) {
          if (result.data.timezones?.length) setTimezones(result.data.timezones)
          if (result.data.currencies?.length) setCurrencies(result.data.currencies)
          if (result.data.languages?.length) setLanguages(result.data.languages)
        }
      })
      .catch(() => {})
  }, [])

  const totalSteps = STEPS.length

  const handleNextStep = async () => {
    let fieldsToValidate: any[] = []

    if (step === 1) {
      fieldsToValidate = ['companyName', 'companyCode']
    } else if (step === 2) {
      fieldsToValidate = ['adminEmail', 'adminUsername', 'adminPassword', 'adminFirstName', 'adminLastName']
    }

    const isValid = await trigger(fieldsToValidate)
    if (isValid) {
      setStep(step + 1)
    }
  }

  const onSubmit = async (data: SetupFormData) => {
    setIsLoading(true)
    setError(null)

    try {
      await setupAdmin(data)
    } catch (err: any) {
      setError(err.message || 'Setup failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const progressValue = (step / totalSteps) * 100

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-2xl w-full space-y-6">
        {/* Logo & Title */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-primary rounded-xl mx-auto flex items-center justify-center">
            <span className="text-primary-foreground text-2xl font-bold">B</span>
          </div>
          <h1 className="text-2xl font-bold">{t('base.setup.title')}</h1>
          <p className="text-muted-foreground text-sm">{t('base.setup.description')}</p>
        </div>

        {/* Step Indicator */}
        <div className="space-y-3">
          <div className="flex justify-between">
            {STEPS.map((s, i) => {
              const StepIcon = s.icon
              const stepNum = i + 1
              const isComplete = step > stepNum
              const isCurrent = step === stepNum
              return (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <div className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300 ease-smooth",
                    isComplete && "bg-primary text-primary-foreground",
                    isCurrent && "bg-primary text-primary-foreground shadow-sm",
                    !isComplete && !isCurrent && "bg-muted text-muted-foreground"
                  )}>
                    {isComplete ? <Check className="h-4 w-4" /> : <StepIcon className="h-4 w-4" />}
                  </div>
                  <span className={cn(
                    "text-xs",
                    isCurrent ? "text-foreground font-medium" : "text-muted-foreground"
                  )}>
                    {t(s.label)}
                  </span>
                </div>
              )
            })}
          </div>
          <Progress value={progressValue} className="h-1" />
        </div>

        {/* Form Card */}
        <Card>
          <form onSubmit={handleSubmit(onSubmit)}>
            <CardContent className="pt-6">
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Step 1: Company */}
              {step === 1 && (
                <div className="space-y-4">
                  <CardHeader className="p-0 pb-4">
                    <CardTitle className="text-lg">{t('base.setup.company_info')}</CardTitle>
                  </CardHeader>

                  <div className="space-y-2">
                    <Label>{t('base.setup.company_name')}</Label>
                    <Input {...register('companyName')} className={cn(errors.companyName && "border-destructive")} />
                    {errors.companyName && <p className="text-[0.8rem] text-destructive">{errors.companyName.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label>{t('base.setup.company_code')}</Label>
                    <Input {...register('companyCode')} placeholder="ACME" className={cn(errors.companyCode && "border-destructive")} />
                    {errors.companyCode && <p className="text-[0.8rem] text-destructive">{errors.companyCode.message}</p>}
                  </div>
                </div>
              )}

              {/* Step 2: Admin */}
              {step === 2 && (
                <div className="space-y-4">
                  <CardHeader className="p-0 pb-4">
                    <CardTitle className="text-lg">{t('base.setup.admin_account')}</CardTitle>
                  </CardHeader>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('base.field.first_name')}</Label>
                      <Input {...register('adminFirstName')} className={cn(errors.adminFirstName && "border-destructive")} />
                      {errors.adminFirstName && <p className="text-[0.8rem] text-destructive">{errors.adminFirstName.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>{t('base.field.last_name')}</Label>
                      <Input {...register('adminLastName')} className={cn(errors.adminLastName && "border-destructive")} />
                      {errors.adminLastName && <p className="text-[0.8rem] text-destructive">{errors.adminLastName.message}</p>}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>{t('base.setup.email_address')}</Label>
                    <Input {...register('adminEmail')} type="email" className={cn(errors.adminEmail && "border-destructive")} />
                    {errors.adminEmail && <p className="text-[0.8rem] text-destructive">{errors.adminEmail.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label>{t('base.auth.username')}</Label>
                    <Input {...register('adminUsername')} className={cn(errors.adminUsername && "border-destructive")} />
                    {errors.adminUsername && <p className="text-[0.8rem] text-destructive">{errors.adminUsername.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label>{t('base.auth.password')}</Label>
                    <Input {...register('adminPassword')} type="password" className={cn(errors.adminPassword && "border-destructive")} />
                    {errors.adminPassword && <p className="text-[0.8rem] text-destructive">{errors.adminPassword.message}</p>}
                  </div>
                </div>
              )}

              {/* Step 3: Settings */}
              {step === 3 && (
                <div className="space-y-4">
                  <CardHeader className="p-0 pb-4">
                    <CardTitle className="text-lg">{t('base.setup.system_settings')}</CardTitle>
                  </CardHeader>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>{t('base.field.timezone')}</Label>
                      <Select defaultValue={watch('timezone')} onValueChange={(v) => setValue('timezone', v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {timezones.length > 0 ? timezones.map((tz) => (
                            <SelectItem key={tz.name} value={tz.name}>
                              {tz.label || tz.name}
                            </SelectItem>
                          )) : (
                            <SelectItem value="UTC">UTC</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>{t('base.field.currency')}</Label>
                      <Select defaultValue={watch('currency')} onValueChange={(v) => setValue('currency', v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {currencies.length > 0 ? currencies.map((cur) => (
                            <SelectItem key={cur.code} value={cur.code}>
                              {cur.symbol} {cur.code} - {cur.name}
                            </SelectItem>
                          )) : (
                            <SelectItem value="USD">USD - US Dollar</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>{t('base.field.language')}</Label>
                      <Select defaultValue={watch('language')} onValueChange={(v) => setValue('language', v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {languages.length > 0 ? languages.map((lang) => (
                            <SelectItem key={lang.isoCode} value={lang.isoCode}>
                              {lang.name} ({lang.nativeName})
                            </SelectItem>
                          )) : (
                            <SelectItem value="en_US">English (US)</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="enableDemo"
                        checked={watch('enableDemo')}
                        onCheckedChange={(checked) => setValue('enableDemo', checked === true)}
                      />
                      <Label htmlFor="enableDemo" className="font-normal cursor-pointer">{t('base.setup.install_demo')}</Label>
                    </div>

                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="enableMultiTenant"
                        checked={watch('enableMultiTenant')}
                        onCheckedChange={(checked) => setValue('enableMultiTenant', checked === true)}
                      />
                      <Label htmlFor="enableMultiTenant" className="font-normal cursor-pointer">{t('base.setup.multi_tenancy')}</Label>
                    </div>

                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="enableAudit"
                        checked={watch('enableAudit')}
                        onCheckedChange={(checked) => setValue('enableAudit', checked === true)}
                      />
                      <Label htmlFor="enableAudit" className="font-normal cursor-pointer">{t('base.setup.audit_logging')}</Label>
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="mt-6 flex justify-between">
                {step > 1 ? (
                  <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                    {t('base.action.previous')}
                  </Button>
                ) : <div />}

                {step < totalSteps ? (
                  <Button type="button" onClick={handleNextStep}>
                    {t('base.action.next')}
                  </Button>
                ) : (
                  <Button type="submit" disabled={isLoading}>
                    {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isLoading ? t('base.msg.installing') : t('base.action.complete_setup')}
                  </Button>
                )}
              </div>
            </CardContent>
          </form>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Buildlish
        </p>
      </div>
    </div>
  )
}
