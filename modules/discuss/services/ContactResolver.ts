import { ModelRegistry } from '@buildlish/core'
import { ContactIdentity } from '../models/ContactIdentity.model'

/**
 * ContactResolver — turns a channel-native handle into a unified
 * Contact, creating one when the person is genuinely new.
 *
 * Ported in spirit from Chatwoot's ContactInboxWithContactBuilder.
 * The InboxRouter calls `resolve()` on every inbound BEFORE it
 * touches the conversation, so the conversation can carry a stable
 * `contactId` and the whole thread joins the customer's history.
 *
 * Resolution order (first hit wins):
 *   1. Exact identity   — (channelId, sourceId) already mapped.
 *   2. Cross-channel    — an identity on another channel with the
 *                         same email or phone → reuse its contact.
 *   3. Contacts table   — a Contact whose email / phone matches.
 *   4. Create           — new Contact (flagged isLead) + identity.
 *
 * The contacts table is reached through the ModelRegistry, not a
 * package import, so Discuss has no hard compile dep on the
 * contacts module. If contacts is disabled, identities still
 * dedupe inbound on their own (contactId stays null).
 */

export interface ResolveInput {
  channelId: string
  channelKind?: string
  sourceId: string
  displayName?: string
  avatarUrl?: string
  /** Optional explicit contact points the adapter already knows. */
  email?: string
  phone?: string
}

export interface ResolveResult {
  identityId: string
  contactId: string | null
  contactIsNew: boolean
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9][0-9\s\-().]{5,}$/

export class ContactResolver {
  static async resolve(input: ResolveInput): Promise<ResolveResult | null> {
    try {
      // Derive contact points from the handle itself when the
      // adapter didn't hand them over (email channels put the
      // address in sourceId; phone channels put the number there).
      const email = normaliseEmail(input.email) || (EMAIL_RE.test(input.sourceId) ? normaliseEmail(input.sourceId) : undefined)
      const phone = normalisePhone(input.phone) || (PHONE_RE.test(input.sourceId) ? normalisePhone(input.sourceId) : undefined)

      // 1. Exact identity already mapped → done.
      const existing = await firstRow(ContactIdentity, { channelId: input.channelId, sourceId: input.sourceId })
      if (existing) {
        await touchIdentity(existing.id, input, { email, phone })
        return { identityId: existing.id, contactId: existing.contactId ?? null, contactIsNew: false }
      }

      // 2. Cross-channel: same email / phone seen on another channel.
      let contactId: string | null = null
      if (email) {
        const sib = await firstRow(ContactIdentity, { email })
        if (sib?.contactId) contactId = sib.contactId
      }
      if (!contactId && phone) {
        const sib = await firstRow(ContactIdentity, { phone })
        if (sib?.contactId) contactId = sib.contactId
      }

      // 3 + 4. Fall through to the contacts table (find-or-create).
      let contactIsNew = false
      if (!contactId) {
        const resolved = await this.findOrCreateContact({ email, phone, name: input.displayName })
        contactId = resolved.contactId
        contactIsNew = resolved.isNew
      }

      // Create the identity row that anchors this handle.
      const identity: any = await (ContactIdentity as any).create({
        channelId: input.channelId,
        contactId,
        sourceId: input.sourceId,
        kind: input.channelKind,
        displayName: input.displayName,
        avatarUrl: input.avatarUrl,
        email,
        phone,
        lastSeenAt: new Date().toISOString(),
      })

      return { identityId: identity.id, contactId, contactIsNew }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[ContactResolver] resolve failed:', err)
      return null
    }
  }

  /** List every channel handle that resolves to a contact — powers
   *  the "also reachable on" panel and multi-channel reply. */
  static async identitiesForContact(contactId: string): Promise<any[]> {
    return (await (ContactIdentity as any).findAll({ where: { contactId }, limit: 200 } as any).catch(() => [])) || []
  }

  private static async findOrCreateContact(input: { email?: string; phone?: string; name?: string }): Promise<{ contactId: string | null; isNew: boolean }> {
    const Contact = ModelRegistry.get('contacts') as any
    if (!Contact) return { contactId: null, isNew: false } // contacts module disabled — degrade gracefully.

    // Find by email, then phone.
    if (input.email) {
      const hit = await firstRow(Contact, { email: input.email })
      if (hit) return { contactId: hit.id, isNew: false }
    }
    if (input.phone) {
      for (const field of ['phone', 'mobile']) {
        const hit = await firstRow(Contact, { [field]: input.phone })
        if (hit) return { contactId: hit.id, isNew: false }
      }
    }

    // Create a fresh contact. New inbound stranger → lead.
    const created: any = await (Contact as any).create({
      kind: 'individual',
      name: input.name || input.email || input.phone || 'Unknown contact',
      email: input.email,
      phone: input.phone,
      isLead: true,
    }).catch(() => null)
    return { contactId: created?.id ?? null, isNew: !!created }
  }
}

async function firstRow(Model: any, where: Record<string, any>): Promise<any | null> {
  const rows: any[] = await (Model as any).findAll({ where, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

async function touchIdentity(id: string, input: ResolveInput, points: { email?: string; phone?: string }): Promise<void> {
  const patch: Record<string, any> = { lastSeenAt: new Date().toISOString() }
  if (input.displayName) patch.displayName = input.displayName
  if (input.avatarUrl) patch.avatarUrl = input.avatarUrl
  if (points.email) patch.email = points.email
  if (points.phone) patch.phone = points.phone
  await (ContactIdentity as any).update(id, patch).catch(() => null)
}

function normaliseEmail(v?: string): string | undefined {
  if (!v) return undefined
  const t = v.trim().toLowerCase()
  return EMAIL_RE.test(t) ? t : undefined
}

function normalisePhone(v?: string): string | undefined {
  if (!v) return undefined
  const digits = v.replace(/[^0-9+]/g, '')
  return digits.length >= 6 ? digits : undefined
}
