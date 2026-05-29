import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { LLMProviderRegistry, type AIMessage } from '@buildlish/module-ai'
import { WebCodeComponent } from '../../models/WebCodeComponent.model'
import { CodeCompiler } from '../../services/CodeCompiler'

const SYSTEM = `You are an expert React + TypeScript component author.
Produce a single TSX file that exports a default React function component.

RULES:
- Pure function component using React 19 (no class components).
- Export the component as the default export.
- Inline Tailwind classes for styling.
- Accept a typed props interface — declare it just above the component.
- No external imports beyond "react".
- Output ONLY the TSX source — no markdown, no commentary.`

/**
 * generate_component — synthesize a WebCodeComponent (TSX source) from a prompt,
 * persist it, compile it via @swc/core, and return the component code.
 */
export default class GenerateComponentSkill extends BaseSkill {
  readonly name = 'website.generate_component'
  readonly description = 'Generate a custom React (TSX) code component from a prompt and compile it.'

  readonly inputSchema = {
    type: 'object',
    required: ['prompt', 'name', 'code'],
    properties: {
      prompt: { type: 'string' },
      name: { type: 'string' },
      code: { type: 'string', description: 'Unique component code (used as the import name).' },
      projectId: { type: 'string' },
      providerId: { type: 'string' },
      modelName: { type: 'string' },
      runtime: { type: 'string', enum: ['server', 'client', 'iframe'], default: 'client' },
    },
  }

  async execute(input: Record<string, any>, context: SkillContext): Promise<SkillResult> {
    const messages: AIMessage[] = [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: `Component spec: ${input.prompt}\n\nName: ${input.name}\nCode: ${input.code}` },
    ]

    const completion = await LLMProviderRegistry.complete(input.providerId, {
      messages,
      temperature: 0.3,
      maxTokens: 3000,
      attribution: { userId: context.userId },
    })

    const source = this.stripFences(completion.content ?? '')
    if (!source.trim()) {
      return { success: false, error: 'LLM returned empty source' }
    }

    const row: any = await WebCodeComponent.create({
      name: input.name,
      code: input.code,
      language: 'tsx',
      runtime: input.runtime ?? 'client',
      sourceCode: source,
      status: 'draft',
      projectId: input.projectId ?? null,
    })

    const compile = await CodeCompiler.compile(row.id)
    return {
      success: compile.ok,
      message: compile.ok
        ? `Component "${input.name}" compiled successfully.`
        : `Component created but compilation failed: ${compile.error}`,
      output: {
        codeComponentId: row.id,
        source,
        compiled: compile.ok,
        error: compile.error,
        tokens: {
          input: completion.tokensUsed?.input ?? 0,
          output: completion.tokensUsed?.output ?? 0,
          total: completion.tokensUsed?.total ?? 0,
        },
      },
      artifacts: [
        { type: 'tsx', name: `${input.code}.tsx`, filePath: `components/code/${input.code}.tsx`, content: source, language: 'tsx' },
      ],
    }
  }

  private stripFences(text: string): string {
    const m = text.match(/```(?:tsx|jsx|ts|js|typescript|javascript)?\s*([\s\S]*?)```/)
    return m ? m[1].trim() : text.trim()
  }
}
