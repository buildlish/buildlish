import { WhatsAppTemplateComponent } from '../models/WhatsAppTemplateComponent.model'

/**
 * TemplateRenderer — turns a template + conversation context into
 * the components array Meta's Cloud API expects.
 *
 * Meta's send-template payload looks like:
 *   { name, language: { code }, components: [
 *       { type: 'header', parameters: [{ type: 'text', text: 'Acme' }] },
 *       { type: 'body',   parameters: [{ type: 'text', text: 'INV-001' },
 *                                       { type: 'text', text: '$120' }] },
 *       { type: 'button', sub_type: 'quick_reply', index: '0',
 *         parameters: [{ type: 'payload', payload: 'CONFIRM' }] },
 *   ] }
 *
 * Our `WhatsAppTemplateComponent.variables` array describes how
 * each `{{n}}` placeholder gets sourced:
 *   { index: 1, source: 'literal'|'contact.name'|'conv.title'|'arg', value?, sample }
 *
 * `arg.<key>` looks up `templateVariables` passed at send time,
 * letting the agent provide dynamic content per message without
 * altering the template itself.
 */
export class TemplateRenderer {
  static async render(
    template: any,
    conversation: any,
    message: any,
    sendArgs: Record<string, any>,
  ): Promise<any[]> {
    const components: any[] = await (WhatsAppTemplateComponent as any).findAll({
      where: { templateId: template.id }, limit: 50,
    } as any).catch(() => [])
    components.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))

    const out: any[] = []
    for (const c of components) {
      switch (c.componentType) {
        case 'header': {
          const params = await this.resolveVariables(c.variables, conversation, message, sendArgs, c.format)
          if (c.format === 'text' && params.length > 0) {
            out.push({ type: 'header', parameters: params })
          } else if (c.format === 'image' && c.exampleMediaUrl) {
            out.push({ type: 'header', parameters: [{ type: 'image', image: { link: c.exampleMediaUrl } }] })
          } else if (c.format === 'video' && c.exampleMediaUrl) {
            out.push({ type: 'header', parameters: [{ type: 'video', video: { link: c.exampleMediaUrl } }] })
          } else if (c.format === 'document' && c.exampleMediaUrl) {
            out.push({ type: 'header', parameters: [{ type: 'document', document: { link: c.exampleMediaUrl } }] })
          }
          break
        }
        case 'body': {
          const params = await this.resolveVariables(c.variables, conversation, message, sendArgs, 'text')
          if (params.length > 0) out.push({ type: 'body', parameters: params })
          break
        }
        case 'footer':
          // Meta's footer is static text — no parameters.
          break
        case 'buttons': {
          const buttons: any[] = Array.isArray(c.buttons) ? c.buttons : []
          for (let i = 0; i < buttons.length; i++) {
            const btn = buttons[i]
            if (btn.type === 'quick_reply') {
              out.push({
                type: 'button',
                sub_type: 'quick_reply',
                index: String(i),
                parameters: [{ type: 'payload', payload: btn.payload || btn.text }],
              })
            } else if (btn.type === 'url' && Array.isArray(btn.variables)) {
              const params = await this.resolveVariables(btn.variables, conversation, message, sendArgs, 'text')
              if (params.length > 0) {
                out.push({ type: 'button', sub_type: 'url', index: String(i), parameters: params })
              }
            }
          }
          break
        }
      }
    }
    return out
  }

  /**
   * Resolve the `variables[]` for a component into Meta's
   * `parameters[]` shape. Each variable's `source` decides where
   * the value comes from:
   *
   *   literal           — the `value` field straight through
   *   contact.<field>   — pull from contact-side fields on the conv
   *   conv.<field>      — pull from conversation-row fields
   *   arg.<key>         — pull from sendArgs (per-message)
   */
  private static async resolveVariables(
    vars: any,
    conversation: any,
    _message: any,
    sendArgs: Record<string, any>,
    paramKind: 'text' | 'image' | 'video' | 'document' | 'location',
  ): Promise<any[]> {
    if (!Array.isArray(vars)) return []
    const sorted = [...vars].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    const out: any[] = []
    for (const v of sorted) {
      const raw = this.resolveSource(v, conversation, sendArgs)
      if (raw == null) continue
      if (paramKind === 'text') {
        out.push({ type: 'text', text: String(raw) })
      } else {
        out.push({ type: paramKind, [paramKind]: { link: String(raw) } })
      }
    }
    return out
  }

  private static resolveSource(v: any, conversation: any, sendArgs: Record<string, any>): any {
    const source = String(v?.source ?? 'literal')
    if (source === 'literal') return v.value
    if (source.startsWith('arg.')) {
      const key = source.slice(4)
      return sendArgs[key] ?? v.sample ?? null
    }
    if (source.startsWith('conv.')) {
      const path = source.slice(5).split('.')
      let cur: any = conversation
      for (const p of path) cur = cur?.[p]
      return cur ?? v.sample ?? null
    }
    if (source.startsWith('contact.')) {
      const path = source.slice(8).split('.')
      const participants = Array.isArray(conversation?.participants) ? conversation.participants : []
      const contact = participants.find((p: any) => p.kind === 'contact') || {}
      let cur: any = contact
      for (const p of path) cur = cur?.[p]
      return cur ?? v.sample ?? null
    }
    return v.value ?? null
  }
}
