import { notFound } from 'next/navigation'
import { getNodesForPage } from '@/lib/api'
import { StudioShell } from '@/components/studio/StudioShell'

const ERP_API_URL = process.env.ERP_API_URL || 'http://localhost:3000'

async function fetchPage(pageId: string): Promise<any | null> {
  try {
    const res = await fetch(`${ERP_API_URL}/api/v1/data/web_pages/${pageId}`, { cache: 'no-store' })
    if (!res.ok) return null
    const json = await res.json()
    return json?.data ?? null
  } catch {
    return null
  }
}

type Props = { params: Promise<{ pageId: string }> }

export default async function StudioPage({ params }: Props) {
  const { pageId } = await params
  const page = await fetchPage(pageId)
  if (!page) notFound()

  const nodes = await getNodesForPage(pageId)
  const pagePath = page.isHomepage ? '/' : `/${page.slug}`

  const previewBaseUrl = process.env.WEB_PREVIEW_BASE_URL || ''

  return (
    <StudioShell
      pageId={pageId}
      projectId={page.projectId}
      pagePath={pagePath}
      initialNodes={nodes}
      initialRootNodeId={page.rootNodeId ?? null}
      previewBaseUrl={previewBaseUrl}
    />
  )
}
