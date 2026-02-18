import Link from 'next/link'

interface CTAProps {
  props: Record<string, unknown>
}

export function CTABlock({ props }: CTAProps) {
  const headline = (props.headline as string) || 'Ready to get started?'
  const subtitle = (props.subtitle as string) || ''
  const buttonText = (props.buttonText as string) || 'Get Started'
  const buttonUrl = (props.buttonUrl as string) || '/'
  const style = (props.style as string) || 'centered'

  if (style === 'split') {
    return (
      <section className="bg-blue-600 px-6 py-16">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 md:flex-row">
          <div>
            <h2 className="text-3xl font-bold text-white">{headline}</h2>
            {subtitle && <p className="mt-2 text-lg text-blue-100">{subtitle}</p>}
          </div>
          <Link
            href={buttonUrl}
            className="inline-flex shrink-0 rounded-lg bg-white px-8 py-3 text-base font-semibold text-blue-600 shadow-sm transition-colors hover:bg-gray-100"
          >
            {buttonText}
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="bg-blue-600 px-6 py-20">
      <div className="mx-auto max-w-4xl text-center">
        <h2 className="text-3xl font-bold text-white">{headline}</h2>
        {subtitle && <p className="mt-4 text-lg text-blue-100">{subtitle}</p>}
        <div className="mt-8">
          <Link
            href={buttonUrl}
            className="inline-flex rounded-lg bg-white px-8 py-3 text-base font-semibold text-blue-600 shadow-sm transition-colors hover:bg-gray-100"
          >
            {buttonText}
          </Link>
        </div>
      </div>
    </section>
  )
}
