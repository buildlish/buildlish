import type { AIMessage } from './types'
import { LLMProviderRegistry } from './LLMProviderRegistry'

/**
 * Compaction — keep agent conversations from blowing past model
 * context limits by summarising the older middle of the history into
 * a single "what happened so far" message.
 *
 * Strategy (deliberately simple — no encoder-aware tokenisation):
 *
 *   - The harness passes in the current `messages[]` + approximate
 *     character budget (chars ≈ 4× tokens for rough planning).
 *   - We keep the FIRST message (the system prompt — domain rules,
 *     core memory, retrieved memories) and the LAST N messages
 *     (recent tool calls + their results — the agent needs these
 *     to keep its current train of thought).
 *   - Everything in between gets summarised by a cheap-rail LLM call
 *     into a single `{ role: 'system', content: 'Earlier in this run...' }`
 *     message.
 *
 * Token estimation is approximate — better to compact a little early
 * than to overflow. We trigger when total chars cross ~80% of the
 * configured budget.
 */

/** Rough chars-per-token; close enough for the trigger heuristic. */
const CHARS_PER_TOKEN = 4

export interface CompactionOptions {
  /** Token budget for the model — defaults to 100k (Claude Sonnet etc.). */
  tokenBudget?: number
  /** Trigger ratio — compact when we cross this fraction of the budget. */
  triggerRatio?: number
  /** How many recent messages to keep verbatim (tool calls + results). */
  keepRecent?: number
}

export interface CompactionResult {
  messages: AIMessage[]
  compacted: boolean
  summarisedCount: number
}

/**
 * Inspect the messages and return either the original list (no
 * compaction needed) or a compacted version. Best-effort: if the
 * summariser LLM fails we drop the oldest middle messages instead
 * of summarising — better truncation than overflow.
 */
export async function maybeCompact(
  messages: AIMessage[],
  options: CompactionOptions = {},
): Promise<CompactionResult> {
  const budget = options.tokenBudget ?? 100_000
  const ratio = options.triggerRatio ?? 0.8
  const keepRecent = options.keepRecent ?? 6

  const totalChars = messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : 0), 0)
  const triggerChars = budget * CHARS_PER_TOKEN * ratio
  if (totalChars < triggerChars) {
    return { messages, compacted: false, summarisedCount: 0 }
  }

  // Need to compact. Carve out [first system, ...middle, ...lastN].
  if (messages.length <= keepRecent + 1) {
    return { messages, compacted: false, summarisedCount: 0 }
  }
  const head = messages[0]
  const tail = messages.slice(-keepRecent)
  const middle = messages.slice(1, messages.length - keepRecent)
  if (middle.length === 0) {
    return { messages, compacted: false, summarisedCount: 0 }
  }

  let summaryText = ''
  try {
    const providerId = await LLMProviderRegistry.routeFor('cheap')
    const middleText = middle.map(m => `[${m.role}${m.toolName ? `:${m.toolName}` : ''}] ${m.content}`).join('\n')
    const result = await LLMProviderRegistry.complete(providerId ?? undefined, {
      messages: [
        { role: 'system', content: 'Summarise this conversation segment in 4–8 sentences. Keep decisions, tool results, and unresolved questions. Drop chitchat.' },
        { role: 'user', content: middleText.slice(0, 24_000) },
      ],
      maxTokens: 600,
      temperature: 0.2,
    })
    summaryText = result.content || ''
  } catch { /* summariser failure → fall through to truncation */ }

  const summaryMessage: AIMessage = {
    role: 'system',
    content: summaryText
      ? `Earlier in this run (${middle.length} message(s) summarised):\n${summaryText}`
      : `Earlier in this run, ${middle.length} message(s) were dropped to stay within context budget. The recent turns below have full fidelity.`,
  }

  const compacted: AIMessage[] = head ? [head, summaryMessage, ...tail] : [summaryMessage, ...tail]
  return { messages: compacted, compacted: true, summarisedCount: middle.length }
}
