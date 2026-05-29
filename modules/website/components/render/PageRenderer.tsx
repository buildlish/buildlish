import { getNodesForPage, type WebPage } from '@/lib/api'
import { BlockRenderer } from '@/components/blocks/BlockRenderer'
import { BindingResolver, type BindingContext } from '@/services/BindingResolver'
import { buildNodeTree, type NodeTreeNode } from './buildTree'
import { resolveTreeStyles } from './resolveStyles'
import { NodeRenderer } from './NodeRenderer'

interface PageRendererProps {
  page: WebPage
  params?: Record<string, string | string[]>
  pageContext?: Record<string, unknown>
}

/**
 * Render a WebPage using the node tree when `rootNodeId` is set, otherwise
 * fall back to the legacy `content` block list. Resolves data bindings on
 * every node before handing the tree to NodeRenderer.
 */
export async function PageRenderer({ page, params, pageContext }: PageRendererProps) {
  if (page.rootNodeId) {
    const flat = await getNodesForPage(page.id)
    if (flat.length > 0) {
      const ctx: BindingContext = {
        params,
        pageContext,
        projectId: page.projectId,
        cache: new Map(),
      }

      // Resolve bindings on every node before tree build — mutates props
      const resolved = await Promise.all(
        flat.map(async (n) => {
          if (!n.bindings) return n
          const merged = await BindingResolver.resolveProps(
            (n.props as Record<string, unknown>) ?? {},
            n.bindings as never,
            ctx,
          )
          return { ...n, props: merged }
        }),
      )

      const { roots, byId } = buildNodeTree(resolved)
      const root = byId.get(page.rootNodeId) ?? roots[0]
      const css = resolveTreeStyles(resolved)

      return (
        <>
          {css ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null}
          {root ? <NodeRenderer node={root as NodeTreeNode} /> : null}
        </>
      )
    }
  }

  return (
    <div>
      {page.content?.map((block, index) => (
        <BlockRenderer key={index} blockType={block.blockType} props={block.props} />
      ))}
    </div>
  )
}
