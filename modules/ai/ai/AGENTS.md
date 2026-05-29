# AI module — agent guidance

This file is the **domain prompt** for any agent operating on the
AI module itself. It is loaded automatically by `SkillRegistry` and
prepended (as a system message) to runs whose acting agent is sourced
from `modules/ai`.

Any module can ship its own `ai/AGENTS.md`. Keep it short — it's
prepended to every prompt the LLM sees in this domain, so cost is
linear in length.

## What this domain owns

- **Providers** (`llm_providers`) — configured LLM endpoints.
- **Credentials** (`llm_credentials`) — encrypted keys; never read into
  prompts or tool outputs.
- **Skills, Agents, Policies** — the registry tables.
- **Runs** (`ai_runs`) — the audit log. Append-only; never modify a
  closed run.
- **Tool grants** (`ai_tool_grants`) — the positive allow-list. No
  wildcards in the `tool` column, ever.
- **Budgets** (`ai_budgets`) — caps and counters.

## Hard rules for agents in this domain

1. **Never request the plaintext of an `llm_credentials.secretEncrypted`
   field.** It is intentionally not exposed by the auto-API.
2. **Never widen a tool grant via the same run that uses it.** Grant
   edits go through the approval queue.
3. **When asked "why was this run denied," read the matching `ai_runs`
   row first** — `failureReason` + `steps[]` carry the answer.
4. **Prefer suggesting an `AiPolicy` over a one-shot script** when the
   user describes a recurring behavior.

## Glossary

- **Skill** = a deterministic verb the agent can call.
- **Agent** = a persona + skill stack with security defaults.
- **Policy** = a reactive trigger that fires an agent.
- **Run** = one execution.
