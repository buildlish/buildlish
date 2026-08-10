/**
 * ReductoExtractionProvider — plugs Reducto into the documents extraction
 * pipeline. The documents module's worker calls this provider whenever a
 * DocumentType's `extractionTemplate.kind` is `reducto`.
 *
 * Wiring:
 *   import { registerExtractionProvider } from '@buildlish/module-documents'
 *   registerExtractionProvider(new ReductoExtractionProvider())
 *
 * Template shape on DocumentType.extractionTemplate:
 *   {
 *     kind: 'reducto',
 *     configCode?: 'invoice_extract',     // ReductoConfig.code (preferred)
 *     mode?: 'parse' | 'extract' | 'split' | 'pipeline',
 *     parseOptions?: { ocr_mode, chunking, table_summary, … },
 *     schema?: {…JSON Schema…},          // for extract/pipeline
 *     systemPrompt?: '…',
 *     targetFields?: ['invoice_number','total_amount',…],
 *     fieldMapping?: [{sourceJsonPath, targetFieldKey, valueType}]
 *   }
 *
 * The provider records every call in ReductoParseJob (audit) and
 * delegates the actual HTTP I/O to ReductoClient.
 */
import { logger } from '@buildlish/core'
import type { ExtractionProvider, ExtractionInput, ExtractionResult, ExtractedField } from '@buildlish/module-documents'
import { ReductoClient } from './ReductoClient'
import { ReductoCredential } from '../models/ReductoCredential.model'
import { ReductoConfig } from '../models/ReductoConfig.model'
import { ReductoParseJob } from '../models/ReductoParseJob.model'

const yearCode = (): string => {
  const yyyy = new Date().getFullYear()
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `REDUCTO-${yyyy}-${rand}`
}

export class ReductoExtractionProvider implements ExtractionProvider {
  readonly name = 'reducto'

  supports(template: any, _mimeType?: string): boolean {
    if (!template) return false
    if (template.kind === 'reducto') return true
    if (typeof template.provider === 'string' && template.provider === 'reducto') return true
    return false
  }

  async extract(input: ExtractionInput): Promise<ExtractionResult> {
    const { documentId, fileUrl, mimeType, type, template } = input

    // Resolve config — either by code from the template, or default
    let config: any = null
    if (template?.configCode) {
      config = await ReductoConfig.getByCode(template.configCode)
      if (!config) logger.warn(`[reducto] config '${template.configCode}' not found; using template inline options`)
    }

    // Resolve credential — config-pinned or tenant default
    let credentialId: string | null = null
    let client: ReductoClient | null = null
    if (config?.credentialId) {
      try {
        client = await ReductoClient.fromCredential(config.credentialId)
        credentialId = config.credentialId
      } catch (err) {
        logger.warn(`[reducto] pinned credential ${config.credentialId} unavailable: ${(err as Error).message}`)
      }
    }
    if (!client) {
      client = await ReductoClient.forDefault()
      credentialId = client?.credentialId ?? null
    }
    if (!client) {
      throw new Error('[reducto] no API credential available — add a ReductoCredential or set REDUCTO_API_KEY')
    }

    const mode: 'parse' | 'extract' | 'split' | 'pipeline' =
      template?.mode || config?.mode || (template?.schema || config?.extractSchema ? 'extract' : 'parse')

    const endpoint = `/${mode}`
    const startedAt = new Date()

    // Open a job row up front so partial failures still get recorded
    const job: any = await ReductoParseJob.create({
      code: yearCode(),
      documentId,
      documentTypeId: type?.id ?? null,
      credentialId,
      configId: config?.id ?? null,
      mode,
      endpoint,
      documentUrl: fileUrl,
      mimeType,
      state: 'running',
      startedAt,
      attemptNumber: 1,
    })

    try {
      // ─── Build request bodies ────────────────────────────────────
      const parseOptions = mergeOptions(template?.parseOptions, config?.parseOptions)
      const schema = template?.schema ?? config?.extractSchema
      const systemPrompt = template?.systemPrompt ?? config?.extractSystemPrompt
      const arrayMode = !!(template?.arrayMode ?? config?.extractArrayMode)
      const generateCitations = !!(template?.generateCitations ?? config?.generateCitations)
      const splitDescription = template?.splitDescription ?? config?.splitDescription

      let response: any
      let contentText: string | undefined
      let chunks: any[] | undefined
      let usage: any = {}
      let extractedRaw: any = undefined
      let citations: any = undefined

      if (mode === 'parse') {
        response = await client.parse(fileUrl, parseOptions)
        chunks = response?.result?.chunks
        contentText = stitchContent(response?.result)
        usage = response?.usage
      } else if (mode === 'extract') {
        if (!schema) throw new Error('[reducto] extract mode requires a JSON schema (template.schema or config.extractSchema)')
        response = await client.extract(fileUrl, schema, {
          system_prompt: systemPrompt,
          array_mode: arrayMode,
          generate_citations: generateCitations,
          options: parseOptions,
        })
        extractedRaw = response?.result
        citations = response?.citations
        usage = response?.usage
      } else if (mode === 'split') {
        if (!splitDescription) throw new Error('[reducto] split mode requires splitDescription')
        response = await client.split(fileUrl, splitDescription)
        usage = response?.usage
      } else {
        response = await client.pipeline(fileUrl, {
          parse: { options: parseOptions },
          ...(schema ? { extract: { schema, system_prompt: systemPrompt, array_mode: arrayMode, generate_citations: generateCitations } } : {}),
          ...(splitDescription ? { split: { split_description: splitDescription } } : {}),
        })
        chunks = response?.parse?.result?.chunks
        contentText = stitchContent(response?.parse?.result)
        extractedRaw = response?.extract?.result
        citations = response?.extract?.citations
        usage = response?.usage || response?.parse?.usage
      }

      // ─── Map → ExtractedField[] ──────────────────────────────────
      const fields = mapToFields(
        extractedRaw,
        template?.fieldMapping ?? config?.fieldMapping,
        Array.isArray(template?.targetFields) ? template.targetFields : input.targetFields,
      )

      const completedAt = new Date()
      const durationMs = completedAt.getTime() - startedAt.getTime()
      const numPages = Number(usage?.num_pages ?? 0)
      const numSeconds = Number(usage?.num_seconds ?? 0)

      await ReductoParseJob.update(job.id, {
        state: 'succeeded',
        responsePayload: response,
        chunks: chunks ?? null,
        extractedFields: fields.reduce((acc: any, f) => { acc[f.fieldKey] = f.value; return acc }, {}),
        citations: citations ?? null,
        numPages,
        numSeconds,
        durationMs,
        completedAt,
        httpStatus: 200,
      })

      if (credentialId) {
        await ReductoCredential.trackUsage(credentialId, numPages, numSeconds).catch(() => {})
      }
      if (config?.id) {
        await ReductoConfig.update(config.id, {
          usageCount: (config.usageCount || 0) + 1,
          lastUsedAt: completedAt.toISOString(),
        }).catch(() => {})
      }

      const result: ExtractionResult = {
        modelId: `reducto/${mode}`,
        provider: 'reducto',
        fields,
        contentText,
        rawResponse: response,
        durationMs,
      }
      return result
    } catch (err: any) {
      const status = err?.status ?? null
      await ReductoParseJob.update(job.id, {
        state: 'failed',
        errorMessage: String(err?.message || err).slice(0, 2000),
        httpStatus: status,
        completedAt: new Date(),
        durationMs: Date.now() - startedAt.getTime(),
        responsePayload: err?.body ?? null,
      }).catch(() => {})
      throw err
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────

function mergeOptions(a: any, b: any): Record<string, any> {
  if (!a && !b) return {}
  if (!a) return { ...b }
  if (!b) return { ...a }
  return { ...b, ...a } // inline template wins over config defaults
}

function stitchContent(result: any): string | undefined {
  if (!result) return undefined
  if (typeof result.content === 'string') return result.content
  if (Array.isArray(result.chunks)) {
    return result.chunks.map((c: any) => c?.content || '').filter(Boolean).join('\n\n')
  }
  return undefined
}

/**
 * Promote Reducto's extract result into typed ExtractedField rows.
 *
 *   - Explicit `fieldMapping` wins: jsonpath → fieldKey + valueType
 *   - Otherwise, flatten the top-level object and emit one field per
 *     key. Nested objects/arrays land in a JSON field for the
 *     documents validation engine to inspect.
 */
function mapToFields(raw: any, mapping?: any[], targetFields?: string[]): ExtractedField[] {
  if (raw === undefined || raw === null) return []
  const fields: ExtractedField[] = []

  if (Array.isArray(mapping) && mapping.length > 0) {
    for (const m of mapping) {
      const value = readJsonPath(raw, m.sourceJsonPath)
      if (value === undefined) continue
      fields.push({ fieldKey: m.targetFieldKey, value, confidence: m.confidence })
    }
    return fields
  }

  const source = Array.isArray(raw) ? raw[0] : raw
  if (!source || typeof source !== 'object') return fields
  const keys = Array.isArray(targetFields) && targetFields.length > 0
    ? targetFields
    : Object.keys(source)
  for (const key of keys) {
    if (key in source) fields.push({ fieldKey: key, value: source[key] })
  }
  return fields
}

function readJsonPath(obj: any, path?: string): any {
  if (!path || obj === undefined) return obj
  let p = path.replace(/^\$\.?/, '')
  if (!p) return obj
  const parts = p.split(/[.\[\]]+/).filter(Boolean)
  let cur: any = obj
  for (const part of parts) {
    if (cur === undefined || cur === null) return undefined
    cur = cur[part as any]
  }
  return cur
}
