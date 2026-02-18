interface Testimonial {
  quote: string
  author: string
  role?: string
  avatar?: string
}

interface TestimonialsProps {
  props: Record<string, unknown>
}

export function TestimonialsBlock({ props }: TestimonialsProps) {
  const title = (props.title as string) || 'What Our Customers Say'
  const testimonials = (props.testimonials as Testimonial[]) || []

  return (
    <section className="bg-gray-50 px-6 py-20">
      <div className="mx-auto max-w-7xl">
        <h2 className="text-center text-3xl font-bold text-gray-900">{title}</h2>
        <div className="mt-16 grid gap-8 md:grid-cols-3">
          {testimonials.map((item, index) => (
            <div key={index} className="rounded-xl bg-white p-6 shadow-sm">
              <p className="text-gray-600">&ldquo;{item.quote}&rdquo;</p>
              <div className="mt-6 flex items-center gap-3">
                {item.avatar ? (
                  <img src={item.avatar} alt={item.author} className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-600">
                    {item.author.charAt(0)}
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-gray-900">{item.author}</p>
                  {item.role && <p className="text-xs text-gray-500">{item.role}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
