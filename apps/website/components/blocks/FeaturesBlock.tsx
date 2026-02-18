interface Feature {
  icon?: string
  title: string
  description: string
}

interface FeaturesProps {
  props: Record<string, unknown>
}

export function FeaturesBlock({ props }: FeaturesProps) {
  const title = (props.title as string) || 'Features'
  const subtitle = (props.subtitle as string) || ''
  const columns = (props.columns as number) || 3
  const features = (props.features as Feature[]) || []

  const gridClass = columns === 2 ? 'md:grid-cols-2' : columns === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'

  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="mt-4 text-lg text-gray-600">{subtitle}</p>}
        </div>
        <div className={`mt-16 grid gap-8 ${gridClass}`}>
          {features.map((feature, index) => (
            <div key={index} className="rounded-xl border border-gray-200 p-6 text-center transition-shadow hover:shadow-md">
              {feature.icon && (
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                  <span className="text-xl">{feature.icon}</span>
                </div>
              )}
              <h3 className="text-lg font-semibold text-gray-900">{feature.title}</h3>
              <p className="mt-2 text-sm text-gray-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
