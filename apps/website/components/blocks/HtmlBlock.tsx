interface HtmlProps {
  props: Record<string, unknown>
}

export function HtmlBlock({ props }: HtmlProps) {
  const html = (props.html as string) || ''

  return (
    <section>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  )
}
