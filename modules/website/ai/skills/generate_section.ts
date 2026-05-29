import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { WebAIService } from '../../services/WebAIService'

/**
 * generate_section — produce a node-tree section from a natural-language prompt
 * and persist it under a target page/parent.
 */
export default class GenerateSectionSkill extends BaseSkill {
  readonly name = 'website.generate_section'
  readonly description =
    'Generate a new section on a page from a natural-language prompt. Returns the persisted node ids.'

  readonly inputSchema = {
    type: 'object',
    required: ['prompt', 'pageId'],
    properties: {
      prompt: { type: 'string', description: 'Describe the section to build.' },
      pageId: { type: 'string', description: 'WebPage id to add the section to.' },
      projectId: { type: 'string' },
      parentNodeId: { type: 'string', description: 'Optional WebNode id to nest inside.' },
      providerId: { type: 'string', description: 'LLM provider id.' },
      modelName: { type: 'string' },
      persist: { type: 'boolean', default: true },
    },
  }

  async execute(input: Record<string, any>, context: SkillContext): Promise<SkillResult> {
    const result = await WebAIService.generateSection({
      prompt: input.prompt,
      pageId: input.pageId,
      projectId: input.projectId,
      parentNodeId: input.parentNodeId ?? null,
      providerId: input.providerId,
      modelName: input.modelName,
      userId: context.userId,
      persist: input.persist !== false,
    })
    if (result.status === 'failed') {
      return { success: false, error: result.error, output: { generationId: result.generationId } }
    }
    return {
      success: true,
      message: `Generated ${result.nodes.length} root node(s); persisted ${result.persistedIds?.length ?? 0}.`,
      output: {
        generationId: result.generationId,
        persistedIds: result.persistedIds,
        nodeCount: result.nodes.length,
        tokens: result.tokens,
      },
    }
  }
}
