import { resolveCurrentProject } from '@/lib/api'
import { resolveRoute } from '@/lib/routes'
import { PageRenderer } from '@/components/render/PageRenderer'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'

type Props = {
  params: Promise<{ path?: string[] }>
}

function joinPath(parts?: string[]): string {
  if (!parts || parts.length === 0) return '/'
  return '/' + parts.join('/')
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { path } = await params
  const project = await resolveCurrentProject()
  if (!project) return { title: 'Site' }

  const resolved = await resolveRoute(project.id, joinPath(path))
  if (resolved.kind === 'page' || resolved.kind === 'collection') {
    const page = resolved.page
    return {
      title: page.name,
      description: page.description || undefined,
      keywords: page.keywords || undefined,
      openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
    }
  }
  return { title: 'Not Found' }
}

export default async function CatchAllPage({ params }: Props) {
  const { path } = await params
  const project = await resolveCurrentProject()

  if (!project) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">Welcome</h1>
          <p className="mt-4 text-lg text-gray-500">
            No project has been configured yet. Create one in your ERP dashboard.
          </p>
        </div>
      </div>
    )
  }

  const resolved = await resolveRoute(project.id, joinPath(path))

  switch (resolved.kind) {
    case 'redirect':
      redirect(resolved.target)
    case 'rewrite':
      // Re-resolve internally — render whatever the rewrite target points to.
      // Phase 2 keeps this simple: emit a server redirect; full proxy lands later.
      redirect(resolved.target)
    case 'collection':
      return (
        <PageRenderer
          page={resolved.page}
          params={resolved.params}
          pageContext={{ record: resolved.record }}
        />
      )
    case 'page':
      return <PageRenderer page={resolved.page} params={resolved.params} />
    case 'not_found':
    default:
      notFound()
  }
}
