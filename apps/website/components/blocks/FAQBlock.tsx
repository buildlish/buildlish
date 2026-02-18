interface FAQItem {
  question: string
  answer: string
}

interface FAQProps {
  props: Record<string, unknown>
}

export function FAQBlock({ props }: FAQProps) {
  const title = (props.title as string) || 'Frequently Asked Questions'
  const items = (props.items as FAQItem[]) || []

  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-center text-3xl font-bold text-gray-900">{title}</h2>
        <div className="mt-12 space-y-4">
          {items.map((item, index) => (
            <details key={index} className="group rounded-xl border border-gray-200 bg-white">
              <summary className="flex cursor-pointer items-center justify-between p-6 text-left font-medium text-gray-900">
                {item.question}
                <svg className="h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </summary>
              <div className="px-6 pb-6 text-gray-600">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
