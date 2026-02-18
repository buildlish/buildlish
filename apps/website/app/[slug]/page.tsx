import { getPageBySlug, getAllPublishedPages } from '@/lib/api'
import { BlockRenderer } from '@/components/blocks/BlockRenderer'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = await getPageBySlug(slug)
  if (!page) return { title: 'Not Found' }
  return {
    title: page.name,
    description: page.description || undefined,
    keywords: page.keywords || undefined,
    openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
  }
}

export async function generateStaticParams() {
  const pages = await getAllPublishedPages()
  return pages
    .filter((p) => !p.isHomepage)
    .map((page) => ({ slug: page.slug }))
}

export default async function DynamicPage({ params }: Props) {
  const { slug } = await params
  const page = await getPageBySlug(slug)

  if (!page) {
    notFound()
  }

  return (
    <div>
      {page.content?.map((block, index) => (
        <BlockRenderer key={index} blockType={block.blockType} props={block.props} />
      ))}
    </div>
  )
}
