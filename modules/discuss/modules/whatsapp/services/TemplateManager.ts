import { WhatsAppPhoneNumber } from '../models/WhatsAppPhoneNumber.model'
import { WhatsAppTemplate } from '../models/WhatsAppTemplate.model'
import { WhatsAppTemplateComponent } from '../models/WhatsAppTemplateComponent.model'

/**
 * TemplateManager — the round-trip with Meta's template review.
 *
 *   submitTemplate(id)   POST /<waba-id>/message_templates
 *   syncTemplate(id)     GET  /<template-id>?fields=status,quality_score,...
 *   syncAllForChannel    GET  /<waba-id>/message_templates  (paged)
 *
 * The send-time renderer trusts the row's `componentsJson` — we
 * keep it pre-rendered so a high-volume send doesn't reassemble
 * from per-row components every time. Re-renders on any component
 * update.
 *
 * Failures from Meta come back as `{error: {message, code}}`; we
 * record those onto the template row's `rejectionReason` so the
 * editor surfaces them inline.
 */
export class TemplateManager {
  /** Pre-render the Meta payload from `wa_template_components`
   *  rows and cache it on the template row. */
  static async rerenderComponentsJson(templateId: string): Promise<void> {
    const components: any[] = await (WhatsAppTemplateComponent as any).findAll({
      where: { templateId }, limit: 50,
    } as any).catch(() => [])
    components.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))

    const json: any[] = []
    for (const c of components) {
      switch (c.componentType) {
        case 'header':
          if (c.format === 'text' && c.text) {
            const out: any = { type: 'HEADER', format: 'TEXT', text: c.text }
            if (Array.isArray(c.variables) && c.variables.length > 0) {
              out.example = { header_text: c.variables.map((v: any) => v.sample ?? v.value ?? '') }
            }
            json.push(out)
          } else if (c.exampleMediaUrl) {
            const fmt = (c.format || 'image').toUpperCase()
            json.push({ type: 'HEADER', format: fmt, example: { header_handle: [c.exampleMediaUrl] } })
          }
          break
        case 'body':
          if (c.text) {
            const out: any = { type: 'BODY', text: c.text }
            if (Array.isArray(c.variables) && c.variables.length > 0) {
              out.example = { body_text: [c.variables.map((v: any) => v.sample ?? v.value ?? '')] }
            }
            json.push(out)
          }
          break
        case 'footer':
          if (c.text) json.push({ type: 'FOOTER', text: c.text })
          break
        case 'buttons':
          if (Array.isArray(c.buttons) && c.buttons.length > 0) {
            json.push({
              type: 'BUTTONS',
              buttons: c.buttons.map((b: any) => {
                if (b.type === 'quick_reply') return { type: 'QUICK_REPLY', text: b.text }
                if (b.type === 'url') return { type: 'URL', text: b.text, url: b.url, example: b.example ? [b.example] : undefined }
                if (b.type === 'phone') return { type: 'PHONE_NUMBER', text: b.text, phone_number: b.phone_number }
                return { type: 'QUICK_REPLY', text: b.text || 'OK' }
              }),
            })
          }
          break
      }
    }
    await (WhatsAppTemplate as any).update(templateId, { componentsJson: json })
  }

  /** Submit the template to Meta for review. Updates status to
   *  'submitted' on success, captures the meta_template_id. */
  static async submitTemplate(templateId: string): Promise<{ ok: boolean; error?: string; metaId?: string }> {
    try {
      const tpl: any = await (WhatsAppTemplate as any).findById(templateId).catch(() => null)
      if (!tpl) return { ok: false, error: 'Template not found' }
      const phone = await this.resolvePhoneNumber(tpl.channelId)
      if (!phone) return { ok: false, error: 'Channel has no WhatsAppPhoneNumber row' }

      await this.rerenderComponentsJson(templateId)
      const fresh: any = await (WhatsAppTemplate as any).findById(templateId)
      const url = `https://graph.facebook.com/v21.0/${phone.wabaId}/message_templates`
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${phone.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fresh.name,
          category: fresh.category.toUpperCase(),
          language: fresh.language,
          components: fresh.componentsJson,
        }),
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok) {
        await (WhatsAppTemplate as any).update(templateId, { rejectionReason: json?.error?.message })
        return { ok: false, error: json?.error?.message || `HTTP ${res.status}` }
      }
      await (WhatsAppTemplate as any).update(templateId, {
        status: 'submitted',
        metaTemplateId: json.id,
        rejectionReason: null,
      })
      return { ok: true, metaId: json.id }
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) }
    }
  }

  /** Sync a single template's status from Meta. */
  static async syncTemplate(templateId: string): Promise<{ ok: boolean; status?: string; error?: string }> {
    try {
      const tpl: any = await (WhatsAppTemplate as any).findById(templateId).catch(() => null)
      if (!tpl?.metaTemplateId) return { ok: false, error: 'Template has no metaTemplateId' }
      const phone = await this.resolvePhoneNumber(tpl.channelId)
      if (!phone) return { ok: false, error: 'No phone number for channel' }
      const url = `https://graph.facebook.com/v21.0/${tpl.metaTemplateId}?fields=name,status,category,language,quality_score,rejected_reason`
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${phone.accessToken}` },
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok) return { ok: false, error: json?.error?.message || `HTTP ${res.status}` }
      const status = String(json.status || '').toLowerCase()
      const quality = String(json?.quality_score?.score ?? 'unknown').toLowerCase()
      await (WhatsAppTemplate as any).update(templateId, {
        status: ['approved', 'rejected', 'paused', 'disabled'].includes(status) ? status : tpl.status,
        qualityScore: ['green', 'yellow', 'red'].includes(quality) ? quality : 'unknown',
        rejectionReason: json.rejected_reason || null,
        metaLastSyncedAt: new Date().toISOString(),
      })
      return { ok: true, status }
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) }
    }
  }

  /** Pull every Meta-side template for a channel and upsert. */
  static async syncAllForChannel(channelId: string): Promise<{ ok: boolean; synced?: number; error?: string }> {
    try {
      const phone = await this.resolvePhoneNumber(channelId)
      if (!phone) return { ok: false, error: 'No phone number for channel' }
      let url = `https://graph.facebook.com/v21.0/${phone.wabaId}/message_templates?limit=100&fields=id,name,status,category,language,quality_score,components,rejected_reason`
      let synced = 0
      // Walk paged responses.
      while (url) {
        const res = await fetch(url, { headers: { Authorization: `Bearer ${phone.accessToken}` } })
        const json: any = await res.json().catch(() => null)
        if (!res.ok) return { ok: false, error: json?.error?.message || `HTTP ${res.status}` }
        const data: any[] = Array.isArray(json?.data) ? json.data : []
        for (const meta of data) {
          await this.upsertFromMeta(channelId, meta)
          synced++
        }
        url = json?.paging?.next || ''
      }
      return { ok: true, synced }
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) }
    }
  }

  // ── helpers ────────────────────────────────────────────────────

  private static async resolvePhoneNumber(channelId: string): Promise<any | null> {
    const rows: any[] = await (WhatsAppPhoneNumber as any).findAll({
      where: { channelId, isActive: true }, limit: 1,
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  private static async upsertFromMeta(channelId: string, meta: any): Promise<void> {
    const status = String(meta?.status ?? '').toLowerCase()
    const quality = String(meta?.quality_score?.score ?? 'unknown').toLowerCase()
    const existing: any[] = await (WhatsAppTemplate as any).findAll({
      where: { channelId, name: meta.name, language: meta.language }, limit: 1,
    } as any).catch(() => [])
    if (Array.isArray(existing) && existing.length > 0) {
      await (WhatsAppTemplate as any).update(existing[0].id, {
        metaTemplateId: meta.id,
        status,
        qualityScore: ['green', 'yellow', 'red'].includes(quality) ? quality : 'unknown',
        componentsJson: meta.components,
        rejectionReason: meta.rejected_reason || null,
        metaLastSyncedAt: new Date().toISOString(),
      })
      return
    }
    await (WhatsAppTemplate as any).create({
      channelId,
      name: meta.name,
      metaTemplateId: meta.id,
      category: String(meta.category).toLowerCase(),
      language: meta.language,
      status,
      qualityScore: ['green', 'yellow', 'red'].includes(quality) ? quality : 'unknown',
      componentsJson: meta.components,
      rejectionReason: meta.rejected_reason || null,
      metaLastSyncedAt: new Date().toISOString(),
    })
  }
}
