import { getHomepage } from '@/lib/api'
import { BlockRenderer } from '@/components/blocks/BlockRenderer'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getHomepage()
  if (!page) return { title: 'Home' }
  return {
    title: page.name,
    description: page.description || undefined,
    keywords: page.keywords || undefined,
    openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
  }
}

export default async function HomePage() {
  const page = await getHomepage()

  if (!page) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">Welcome</h1>
          <p className="mt-4 text-lg text-gray-500">
            No homepage has been published yet. Create one in your ERP dashboard.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div>
      {page.content?.map((block, index) => (
        <BlockRenderer key={index} blockType={block.blockType} props={block.props} />
      ))}
    </div>
  )
}
