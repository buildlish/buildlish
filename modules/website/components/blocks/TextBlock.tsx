interface TextProps {
  props: Record<string, unknown>
}

export function TextBlock({ props }: TextProps) {
  const content = (props.content as string) || ''
  const maxWidth = (props.maxWidth as string) || '800px'

  return (
    <section className="px-6 py-16">
      <div className="mx-auto prose prose-lg prose-gray" style={{ maxWidth }}>
        <div dangerouslySetInnerHTML={{ __html: content }} />
      </div>
    </section>
  )
}
