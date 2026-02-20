interface Stat {
  value: string
  label: string
}

interface StatsProps {
  props: Record<string, unknown>
}

export function StatsBlock({ props }: StatsProps) {
  const title = (props.title as string) || ''
  const stats = (props.stats as Stat[]) || []

  return (
    <section className="bg-blue-600 px-6 py-20">
      <div className="mx-auto max-w-7xl">
        {title && <h2 className="mb-12 text-center text-3xl font-bold text-white">{title}</h2>}
        <div className="grid gap-8 md:grid-cols-4">
          {stats.map((stat, index) => (
            <div key={index} className="text-center">
              <p className="text-4xl font-bold text-white">{stat.value}</p>
              <p className="mt-2 text-sm text-blue-200">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
