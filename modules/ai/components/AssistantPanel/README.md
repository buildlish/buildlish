# AssistantPanel — the Buildlish assistant surface

A Claude / Bolt / v0-style assistant that lives in the app shell of every Buildlish tenant. Slides in from the right edge on demand (`Cmd+K` or the floating "Ask AI" button), shows a **chat ↔ live artifact canvas** split, and can:

- Open any view (list / form / kanban / chart) in the canvas
- CRUD records with optional approval gates
- Render dashboards, reports, workflows inline
- Edit modules and views live (via `modules/yahya` and `modules/builder`)
- Trigger workflows (via `modules/workflow`)
- Generate reports (via `modules/reporting`)
- Stream Mosaic-protocol blocks the panel renders natively

## Inspiration

| Tool | What we borrow |
|---|---|
| **Claude artifacts** | Split-screen chat ↔ artifact canvas; one current artifact at a time, switchable history |
| **Bolt.new** | Tool-call streaming, live editor on the right, terminal-style status pills inline |
| **v0** | Iterative refinement — "make the table sortable", "add a filter" |
| **Cursor Composer** | Multi-file diffs as artifacts; approval for destructive ops |
| **Linear command-K** | `Cmd+K` opens from anywhere with current page context attached |

## Files

| File | Role |
|---|---|
| `AssistantPanel.tsx` | Slide-in shell, manages layout (chat-only vs chat+canvas vs fullscreen) |
| `AssistantTrigger.tsx` | Floating "Ask AI" button + Cmd+K shortcut |
| `ChatStream.tsx` | Renders the message turn list (text, tool calls, results, errors, approvals) |
| `Composer.tsx` | Textarea + send button at the bottom of the chat side |
| `ArtifactCanvas.tsx` | Right-side renderer — picks a sub-renderer by artifact kind |
| `ApprovalCard.tsx` | Inline approve/reject card for destructive tool calls |
| `ModelSelector.tsx` | Claude / GPT / Gemini / Adaptive picker |
| `protocol.ts` | The JSON envelope (Turn, Block, ArtifactBlock, ApprovalBlock) — server-shareable |
| `ToolRegistry.ts` | Server-side catalog of tools the agent can call |
| `../../hooks/useAssistant.ts` | Zustand store: open state, turns, current artifact, send/approve actions |

## How to mount

Add **once** to the app shell (e.g. `modules/web/shells/WorkbenchShell.tsx`):

```tsx
import { AssistantPanel, AssistantTrigger } from '@buildlish/module-ai'

export function WorkbenchShell({ children }) {
  return (
    <>
      {children}
      <AssistantTrigger />
      <AssistantPanel />
    </>
  )
}
```

## How to open from anywhere

```tsx
import { openAssistant } from '@buildlish/module-ai'

// "Ask AI about this record" button on a form
<button onClick={() => openAssistant({
  withMessage: 'Summarise this invoice and flag risks',
  context: { kind: 'record', id: invoice.id, label: invoice.name, data: invoice },
})}>
  Ask AI
</button>
```

## Tool registration

Each module that wants to expose actions to the agent registers tools in `ToolRegistry`. Naming convention: `<module>.<action>`.

```ts
// modules/builder/services/registerBuilderTools.ts
import { ToolRegistry } from '@buildlish/module-ai'
import { editView } from './ViewEditor'

ToolRegistry.register({
  name: 'view.edit',
  description: 'Open a view in the builder with proposed changes pre-applied.',
  inputSchema: {
    type: 'object',
    properties: { viewId: { type: 'string' }, changes: { type: 'object' } },
    required: ['viewId'],
  },
  scope: ['view:edit'],
  async execute(args, ctx) {
    const result = await editView(String(args.viewId), args.changes as never, ctx)
    return {
      ok: true,
      summary: `Opened ${args.viewId} for editing`,
      artifact: {
        type: 'artifact', kind: 'view', id: result.id, title: result.title,
        payload: { viewId: result.id, interactive: true },
      },
    }
  },
})
```

Tools with `requiresApproval: true` are intercepted by the gateway — it emits an `ApprovalBlock` to the panel instead of executing, then resumes when the user clicks approve.

## Protocol

The agent streams **blocks**, not raw text. Each block is one of:

| Block | Purpose |
|---|---|
| `text` | Streaming markdown response |
| `tool_call` | "Calling `view.open`…" — shown as a pill in chat |
| `tool_result` | "✓ Opened invoices.list" — green/red pill in chat |
| `artifact` | Materialises on the right canvas; chat shows a tiny "Opened … on the right →" link |
| `approval` | Inline card with Approve / Reject buttons; pauses the agent |
| `error` | Red error pill |

This mirrors the Mosaic protocol described in `MOSAIC_STRATEGY.md` — same envelope shape, just specialised for the assistant surface.

## What's done / what's next

**Shipped today (this skeleton):**
- ✅ Full UI: slide-in panel, chat stream, composer, artifact canvas, approval card, model selector, trigger
- ✅ Global Zustand store with `send` / `resolveApproval` stubs
- ✅ Protocol types (server-shareable)
- ✅ ToolRegistry with 7 tool stubs (`view.open`, `record.list`, `record.delete`, `view.edit`, `module.edit`, `workflow.run`, `report.generate`)
- ✅ Kbd shortcut (Cmd+K), Esc to close, fullscreen toggle
- ✅ Mosaic-style approval gate for destructive ops

**Next pass (sequence matters):**
1. Wire `/api/ai/assistant` SSE route on the gateway — accepts messages, streams blocks
2. Implement `view.open` end-to-end against the existing `ApiRouter` (it already returns view definitions)
3. Implement `record.list` / `record.create` / `record.update` / `record.delete` against `ApiRouter`
4. Wire `ArtifactCanvas` ViewArtifactView to `modules/web`'s `RenderView` component (one-line glue)
5. Bridge `view.edit` → `modules/builder/services/ViewEditor`
6. Bridge `module.edit` → `modules/yahya` (this is the heaviest — it touches generated manifests)
7. Bridge `workflow.run` / `workflow.create` → `modules/workflow`
8. Bridge `report.generate` → `modules/reporting`
9. Add `pin to dashboard` action on artifacts so a chat result can be saved as a home widget
