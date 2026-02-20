import Link from 'next/link'

interface HeroProps {
  props: Record<string, unknown>
}

export function HeroBlock({ props }: HeroProps) {
  const headline = (props.headline as string) || 'Welcome'
  const subtitle = (props.subtitle as string) || ''
  const buttonText = (props.buttonText as string) || ''
  const buttonUrl = (props.buttonUrl as string) || '/'
  const backgroundImage = props.backgroundImage as string
  const alignment = (props.alignment as string) || 'center'

  const alignClass = alignment === 'left' ? 'text-left' : alignment === 'right' ? 'text-right' : 'text-center'

  return (
    <section
      className="relative flex min-h-[500px] items-center justify-center px-6 py-24"
      style={backgroundImage ? { backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { backgroundColor: '#f8fafc' }}
    >
      {backgroundImage && <div className="absolute inset-0 bg-black/40" />}
      <div className={`relative z-10 mx-auto max-w-4xl ${alignClass}`}>
        <h1 className={`text-5xl font-bold tracking-tight ${backgroundImage ? 'text-white' : 'text-gray-900'} sm:text-6xl`}>
          {headline}
        </h1>
        {subtitle && (
          <p className={`mt-6 text-xl ${backgroundImage ? 'text-gray-200' : 'text-gray-600'}`}>
            {subtitle}
          </p>
        )}
        {buttonText && (
          <div className="mt-10">
            <Link
              href={buttonUrl}
              className="inline-flex rounded-lg bg-blue-600 px-8 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              {buttonText}
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
