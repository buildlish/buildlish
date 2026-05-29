import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { WebAIService } from '../../services/WebAIService'
import { WebPage } from '../../models/WebPage.model'

/**
 * generate_page — creates a brand-new WebPage and populates it with an
 * AI-generated node tree in one call.
 */
export default class GeneratePageSkill extends BaseSkill {
  readonly name = 'website.generate_page'
  readonly description = 'Create a new web page and populate it with an AI-generated section tree.'

  readonly inputSchema = {
    type: 'object',
    required: ['prompt', 'projectId', 'slug', 'name'],
    properties: {
      prompt: { type: 'string' },
      projectId: { type: 'string' },
      slug: { type: 'string' },
      name: { type: 'string' },
      pageType: { type: 'string', enum: ['landing', 'about', 'contact', 'blog', 'product', 'custom'], default: 'custom' },
      providerId: { type: 'string' },
      modelName: { type: 'string' },
    },
  }

  async execute(input: Record<string, any>, context: SkillContext): Promise<SkillResult> {
    const page: any = await WebPage.create({
      name: input.name,
      slug: input.slug,
      pageType: input.pageType ?? 'custom',
      status: 'draft',
      projectId: input.projectId,
    })

    const result = await WebAIService.generateSection({
      prompt: input.prompt,
      pageId: page.id,
      projectId: input.projectId,
      parentNodeId: null,
      providerId: input.providerId,
      modelName: input.modelName,
      userId: context.userId,
      persist: true,
    })

    if (result.status === 'failed') {
      return { success: false, error: result.error, output: { pageId: page.id, generationId: result.generationId } }
    }

    if (result.persistedIds?.length) {
      await WebPage.update(page.id, { rootNodeId: result.persistedIds[0] }).catch(() => {})
    }

    return {
      success: true,
      message: `Created page "${input.name}" with ${result.nodes.length} root node(s).`,
      output: {
        pageId: page.id,
        generationId: result.generationId,
        rootNodeId: result.persistedIds?.[0],
        tokens: result.tokens,
      },
    }
  }
}
