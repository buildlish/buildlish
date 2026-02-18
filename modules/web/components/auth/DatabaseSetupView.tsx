import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'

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

export const DatabaseSetupView: React.FC<DatabaseSetupViewProps> = ({
  onSetup,
  onTestConnection,
  onBack
}) => {
  const [step, setStep] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<'untested' | 'testing' | 'success' | 'failed'>('untested')

  const {
    register,
    handleSubmit,
    watch,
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="px-8 pt-8 pb-6 bg-gradient-to-r from-blue-600 to-indigo-600">
            <h1 className="text-2xl font-bold text-white">Database Setup</h1>
            <p className="text-blue-100 mt-2">Configure your Tedred ERP installation</p>

            <div className="flex justify-between mt-6">
              {[1, 2, 3, 4].map((s) => (
                <div key={s} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    step >= s ? 'bg-white text-blue-600' : 'bg-blue-500 text-white'
                  }`}>
                    {s}
                  </div>
                  {s < 4 && (
                    <div className={`w-full h-1 ${
                      step > s ? 'bg-white' : 'bg-blue-500'
                    }`} style={{ width: '100px' }} />
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-between mt-2 text-xs text-blue-100">
              <span>Database</span>
              <span>Company</span>
              <span>Admin</span>
              <span>Settings</span>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="px-8 py-6">
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">Database Connection</h2>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Database Host
                    </label>
                    <input
                      {...register('dbHost')}
                      type="text"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {errors.dbHost && (
                      <p className="mt-1 text-sm text-red-600">{errors.dbHost.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Database Port
                    </label>
                    <input
                      {...register('dbPort', { valueAsNumber: true })}
                      type="number"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {errors.dbPort && (
                      <p className="mt-1 text-sm text-red-600">{errors.dbPort.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Database Name
                  </label>
                  <input
                    {...register('dbName')}
                    type="text"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.dbName && (
                    <p className="mt-1 text-sm text-red-600">{errors.dbName.message}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Database User
                    </label>
                    <input
                      {...register('dbUser')}
                      type="text"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {errors.dbUser && (
                      <p className="mt-1 text-sm text-red-600">{errors.dbUser.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Database Password
                    </label>
                    <input
                      {...register('dbPassword')}
                      type="password"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {errors.dbPassword && (
                      <p className="mt-1 text-sm text-red-600">{errors.dbPassword.message}</p>
                    )}
                  </div>
                </div>

                {onTestConnection && (
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    className="w-full py-2 px-4 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50"
                  >
                    {connectionStatus === 'testing' ? 'Testing...' : 'Test Connection'}
                  </button>
                )}

                {connectionStatus === 'success' && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
                    Connection successful!
                  </div>
                )}

                {connectionStatus === 'failed' && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    Connection failed. Please check your settings.
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">Company Information</h2>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company Name
                  </label>
                  <input
                    {...register('companyName')}
                    type="text"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.companyName && (
                    <p className="mt-1 text-sm text-red-600">{errors.companyName.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company Code
                  </label>
                  <input
                    {...register('companyCode')}
                    type="text"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="ACME"
                  />
                  {errors.companyCode && (
                    <p className="mt-1 text-sm text-red-600">{errors.companyCode.message}</p>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">Administrator Account</h2>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      First Name
                    </label>
                    <input
                      {...register('adminFirstName')}
                      type="text"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {errors.adminFirstName && (
                      <p className="mt-1 text-sm text-red-600">{errors.adminFirstName.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Last Name
                    </label>
                    <input
                      {...register('adminLastName')}
                      type="text"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {errors.adminLastName && (
                      <p className="mt-1 text-sm text-red-600">{errors.adminLastName.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address
                  </label>
                  <input
                    {...register('adminEmail')}
                    type="email"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.adminEmail && (
                    <p className="mt-1 text-sm text-red-600">{errors.adminEmail.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Username
                  </label>
                  <input
                    {...register('adminUsername')}
                    type="text"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.adminUsername && (
                    <p className="mt-1 text-sm text-red-600">{errors.adminUsername.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Password
                  </label>
                  <input
                    {...register('adminPassword')}
                    type="password"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.adminPassword && (
                    <p className="mt-1 text-sm text-red-600">{errors.adminPassword.message}</p>
                  )}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">System Settings</h2>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Timezone
                    </label>
                    <select
                      {...register('timezone')}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="UTC">UTC</option>
                      <option value="America/New_York">Eastern Time</option>
                      <option value="America/Chicago">Central Time</option>
                      <option value="America/Denver">Mountain Time</option>
                      <option value="America/Los_Angeles">Pacific Time</option>
                      <option value="Europe/London">London</option>
                      <option value="Europe/Paris">Paris</option>
                      <option value="Asia/Tokyo">Tokyo</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Currency
                    </label>
                    <select
                      {...register('currency')}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="USD">USD - US Dollar</option>
                      <option value="EUR">EUR - Euro</option>
                      <option value="GBP">GBP - British Pound</option>
                      <option value="JPY">JPY - Japanese Yen</option>
                      <option value="CNY">CNY - Chinese Yuan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Language
                    </label>
                    <select
                      {...register('language')}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="en-US">English (US)</option>
                      <option value="es-ES">Spanish</option>
                      <option value="fr-FR">French</option>
                      <option value="de-DE">German</option>
                      <option value="zh-CN">Chinese</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 pt-4">
                  <label className="flex items-center">
                    <input
                      {...register('enableDemo')}
                      type="checkbox"
                      className="w-4 h-4 border-gray-300 rounded text-blue-600"
                    />
                    <span className="ml-2 text-sm text-gray-700">Install demo data</span>
                  </label>

                  <label className="flex items-center">
                    <input
                      {...register('enableMultiTenant')}
                      type="checkbox"
                      className="w-4 h-4 border-gray-300 rounded text-blue-600"
                    />
                    <span className="ml-2 text-sm text-gray-700">Enable multi-tenancy</span>
                  </label>

                  <label className="flex items-center">
                    <input
                      {...register('enableAudit')}
                      type="checkbox"
                      className="w-4 h-4 border-gray-300 rounded text-blue-600"
                    />
                    <span className="ml-2 text-sm text-gray-700">Enable audit logging</span>
                  </label>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-between">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Previous
                </button>
              )}

              {step === 1 && onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Back
                </button>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="ml-auto px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Next
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isLoading}
                  className="ml-auto px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50"
                >
                  {isLoading ? 'Installing...' : 'Complete Setup'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}