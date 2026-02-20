import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import { Loader2, Database, Building2, UserCog, Settings, Check, AlertCircle, CheckCircle } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

const dbSetupSchema = z.object({
  dbHost: z.string().min(1, 'Database host is required'),
  dbPort: z.number().min(1).max(65535).default(5432),
  dbName: z.string().min(1, 'Database name is required'),
  dbUser: z.string().min(1, 'Database user is required'),
  dbPassword: z.string().min(1, 'Database password is required'),

  companyName: z.string().min(1, 'Company name is required'),
  companyCode: z.string().min(1, 'Company code is required'),

  adminEmail: z.string().email('Invalid email address'),
  adminUsername: z.string().min(3, 'Username must be at least 3 characters'),
  adminPassword: z.string().min(8, 'Password must be at least 8 characters'),
  adminFirstName: z.string().min(1, 'First name is required'),
  adminLastName: z.string().min(1, 'Last name is required'),

  timezone: z.string().default('UTC'),
  currency: z.string().default('USD'),
  language: z.string().default('en-US'),

  enableDemo: z.boolean().default(false),
  enableMultiTenant: z.boolean().default(true),
  enableAudit: z.boolean().default(true)
})

type DbSetupFormData = z.infer<typeof dbSetupSchema>

interface DatabaseSetupViewProps {
  onSetup: (data: DbSetupFormData) => Promise<void>
  onTestConnection?: (data: Partial<DbSetupFormData>) => Promise<boolean>
  onBack?: () => void
}

const STEPS = [
  { icon: Database, label: 'base.setup.step_database' },
  { icon: Building2, label: 'base.setup.step_company' },
  { icon: UserCog, label: 'base.setup.step_admin' },
  { icon: Settings, label: 'base.setup.step_settings' },
]

export const DatabaseSetupView: React.FC<DatabaseSetupViewProps> = ({
  onSetup,
  onTestConnection,
  onBack
}) => {
  const [step, setStep] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<'untested' | 'testing' | 'success' | 'failed'>('untested')

  const { t } = useTranslation()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    trigger
  } = useForm<DbSetupFormData>({
    resolver: zodResolver(dbSetupSchema),
    defaultValues: {
      dbHost: 'localhost',
      dbPort: 5432,
      timezone: 'UTC',
      currency: 'USD',
      language: 'en-US',
      enableMultiTenant: true,
      enableAudit: true
    }
  })

  const handleTestConnection = async () => {
    const isValid = await trigger(['dbHost', 'dbPort', 'dbName', 'dbUser', 'dbPassword'])
    if (!isValid) return

    setConnectionStatus('testing')
    const formData = watch()

    try {
      if (onTestConnection) {
        const success = await onTestConnection({
          dbHost: formData.dbHost,
          dbPort: formData.dbPort,
          dbName: formData.dbName,
          dbUser: formData.dbUser,
          dbPassword: formData.dbPassword
        })
        setConnectionStatus(success ? 'success' : 'failed')
      }
    } catch (err) {
      setConnectionStatus('failed')
    }
  }

  const handleNextStep = async () => {
    let fieldsToValidate: any[] = []

    if (step === 1) {
      fieldsToValidate = ['dbHost', 'dbPort', 'dbName', 'dbUser', 'dbPassword']
    } else if (step === 2) {
      fieldsToValidate = ['companyName', 'companyCode']
    } else if (step === 3) {
      fieldsToValidate = ['adminEmail', 'adminUsername', 'adminPassword', 'adminFirstName', 'adminLastName']
    }

    const isValid = await trigger(fieldsToValidate)
    if (isValid) {
      setStep(step + 1)
    }
  }

  const onSubmit = async (data: DbSetupFormData) => {
    setIsLoading(true)
    setError(null)

    try {
      await onSetup(data)
    } catch (err: any) {
      setError(err.message || 'Setup failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const progressValue = (step / 4) * 100

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-2xl w-full space-y-6">
        {/* Logo & Title */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-primary rounded-xl mx-auto flex items-center justify-center">
            <span className="text-primary-foreground text-2xl font-bold">T</span>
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

              {/* Step 1: Database */}
              {step === 1 && (
                <div className="space-y-4">
                  <CardHeader className="p-0 pb-4">
                    <CardTitle className="text-lg">{t('base.setup.db_connection')}</CardTitle>
                  </CardHeader>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('base.setup.db_host')}</Label>
                      <Input {...register('dbHost')} className={cn(errors.dbHost && "border-destructive")} />
                      {errors.dbHost && <p className="text-[0.8rem] text-destructive">{errors.dbHost.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>{t('base.setup.db_port')}</Label>
                      <Input {...register('dbPort', { valueAsNumber: true })} type="number" className={cn(errors.dbPort && "border-destructive")} />
                      {errors.dbPort && <p className="text-[0.8rem] text-destructive">{errors.dbPort.message}</p>}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>{t('base.setup.db_name')}</Label>
                    <Input {...register('dbName')} className={cn(errors.dbName && "border-destructive")} />
                    {errors.dbName && <p className="text-[0.8rem] text-destructive">{errors.dbName.message}</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('base.setup.db_user')}</Label>
                      <Input {...register('dbUser')} className={cn(errors.dbUser && "border-destructive")} />
                      {errors.dbUser && <p className="text-[0.8rem] text-destructive">{errors.dbUser.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>{t('base.setup.db_password')}</Label>
                      <Input {...register('dbPassword')} type="password" className={cn(errors.dbPassword && "border-destructive")} />
                      {errors.dbPassword && <p className="text-[0.8rem] text-destructive">{errors.dbPassword.message}</p>}
                    </div>
                  </div>

                  {onTestConnection && (
                    <Button type="button" variant="outline" className="w-full" onClick={handleTestConnection} disabled={connectionStatus === 'testing'}>
                      {connectionStatus === 'testing' && <Loader2 className="h-4 w-4 animate-spin" />}
                      {connectionStatus === 'testing' ? t('base.msg.loading') : t('base.action.test_connection')}
                    </Button>
                  )}

                  {connectionStatus === 'success' && (
                    <Alert variant="success">
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>{t('base.msg.connection_success')}</AlertDescription>
                    </Alert>
                  )}
                  {connectionStatus === 'failed' && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{t('base.msg.connection_failed')}</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}

              {/* Step 2: Company */}
              {step === 2 && (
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

              {/* Step 3: Admin */}
              {step === 3 && (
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

              {/* Step 4: Settings */}
              {step === 4 && (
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
                          <SelectItem value="UTC">UTC</SelectItem>
                          <SelectItem value="America/New_York">Eastern Time</SelectItem>
                          <SelectItem value="America/Chicago">Central Time</SelectItem>
                          <SelectItem value="America/Denver">Mountain Time</SelectItem>
                          <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                          <SelectItem value="Europe/London">London</SelectItem>
                          <SelectItem value="Europe/Paris">Paris</SelectItem>
                          <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>{t('base.field.currency')}</Label>
                      <Select defaultValue={watch('currency')} onValueChange={(v) => setValue('currency', v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="USD">USD - US Dollar</SelectItem>
                          <SelectItem value="EUR">EUR - Euro</SelectItem>
                          <SelectItem value="GBP">GBP - British Pound</SelectItem>
                          <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                          <SelectItem value="CNY">CNY - Chinese Yuan</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>{t('base.field.language')}</Label>
                      <Select defaultValue={watch('language')} onValueChange={(v) => setValue('language', v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en-US">English (US)</SelectItem>
                          <SelectItem value="es-ES">Spanish</SelectItem>
                          <SelectItem value="fr-FR">French</SelectItem>
                          <SelectItem value="de-DE">German</SelectItem>
                          <SelectItem value="zh-CN">Chinese</SelectItem>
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
                ) : onBack ? (
                  <Button type="button" variant="outline" onClick={onBack}>
                    {t('base.action.back')}
                  </Button>
                ) : <div />}

                {step < 4 ? (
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
          &copy; {new Date().getFullYear()} Tedred ERP
        </p>
      </div>
    </div>
  )
}
