import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PasswordInput } from '@/components/ui/password-input'
import { cn } from '@/lib/utils'
import { AlertCircle, Loader2 } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
})

type LoginFormData = z.infer<typeof loginSchema>

interface LoginViewProps {
  onLogin: (data: LoginFormData) => Promise<void>
  onForgotPassword?: () => void
  onSignup?: () => void
  logo?: string
  title?: string
  subtitle?: string
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  onForgotPassword,
  onSignup,
  logo,
  title = 'Tedred ERP',
  subtitle
}) => {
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
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <Card>
          <CardHeader className="text-center space-y-2 pb-4">
            {logo ? (
              <img src={logo} alt={title} className="h-12 mx-auto mb-2" />
            ) : (
              <div className="w-14 h-14 bg-primary rounded-xl mx-auto mb-2 flex items-center justify-center">
                <span className="text-primary-foreground text-2xl font-bold">T</span>
              </div>
            )}
            <CardTitle className="text-2xl">{title}</CardTitle>
            <CardDescription>{subtitle || t('base.auth.login_subtitle')}</CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="username">{t('base.auth.username')}</Label>
                <Input
                  {...register('username')}
                  id="username"
                  type="text"
                  placeholder={t('base.auth.username')}
                  autoComplete="username"
                  className={cn(errors.username && "border-destructive")}
                />
                {errors.username && (
                  <p className="text-sm text-destructive">{errors.username.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t('base.auth.password')}</Label>
                <PasswordInput
                  {...register('password')}
                  id="password"
                  placeholder={t('base.auth.password')}
                  autoComplete="current-password"
                  className={cn(errors.password && "border-destructive")}
                />
                {errors.password && (
                  <p className="text-sm text-destructive">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="rememberMe"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setValue('rememberMe', checked === true)}
                  />
                  <Label htmlFor="rememberMe" className="text-sm font-normal cursor-pointer">
                    {t('base.auth.remember_me')}
                  </Label>
                </div>

                {onForgotPassword && (
                  <Button
                    type="button"
                    variant="link"
                    className="px-0 h-auto text-sm"
                    onClick={onForgotPassword}
                  >
                    {t('base.auth.forgot_password')}
                  </Button>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {isLoading ? t('base.auth.signing_in') : t('base.auth.login_title')}
              </Button>

              {onSignup && (
                <div className="text-center text-sm">
                  <span className="text-muted-foreground">{t('base.auth.no_account')} </span>
                  <Button
                    type="button"
                    variant="link"
                    className="px-0 h-auto text-sm"
                    onClick={onSignup}
                  >
                    {t('base.auth.sign_up')}
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Tedred ERP. {t('base.auth.all_rights')}
        </p>
      </div>
    </div>
  )
}
