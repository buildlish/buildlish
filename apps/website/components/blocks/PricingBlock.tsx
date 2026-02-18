import Link from 'next/link'

interface PricingPlan {
  name: string
  price: string
  period?: string
  description?: string
  features: string[]
  buttonText?: string
  buttonUrl?: string
  highlighted?: boolean
}

interface PricingProps {
  props: Record<string, unknown>
}

export function PricingBlock({ props }: PricingProps) {
  const title = (props.title as string) || 'Pricing'
  const subtitle = (props.subtitle as string) || ''
  const plans = (props.plans as PricingPlan[]) || []

  return (
    <section className="px-6 py-20 bg-gray-50">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="mt-4 text-lg text-gray-600">{subtitle}</p>}
        </div>
        <div className="mt-16 grid gap-8 md:grid-cols-3">
          {plans.map((plan, index) => (
            <div
              key={index}
              className={`rounded-2xl p-8 ${
                plan.highlighted
                  ? 'border-2 border-blue-600 bg-white shadow-xl'
                  : 'border border-gray-200 bg-white'
              }`}
            >
              <h3 className="text-lg font-semibold text-gray-900">{plan.name}</h3>
              {plan.description && <p className="mt-2 text-sm text-gray-500">{plan.description}</p>}
              <div className="mt-6">
                <span className="text-4xl font-bold text-gray-900">{plan.price}</span>
                {plan.period && <span className="text-sm text-gray-500">/{plan.period}</span>}
              </div>
              <ul className="mt-8 space-y-3">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                    <svg className="h-4 w-4 shrink-0 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>
              {plan.buttonText && (
                <Link
                  href={plan.buttonUrl || '/'}
                  className={`mt-8 block w-full rounded-lg py-3 text-center text-sm font-semibold transition-colors ${
                    plan.highlighted
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                >
                  {plan.buttonText}
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
