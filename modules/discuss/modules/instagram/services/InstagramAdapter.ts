import { BaseMetaAdapter } from '@buildlish/module-discuss-meta'

/**
 * InstagramAdapter — Instagram DMs. Instagram messaging rides the
 * exact same Send API + `entry[].messaging[]` webhook shape as
 * Messenger (it's the same Graph plumbing behind a linked Page),
 * so this subclass inherits the base wholesale and only differs in
 * identity. Stories/mentions arrive as attachments and fall through
 * the base normaliser.
 */
class InstagramAdapterImpl extends BaseMetaAdapter {
  code = 'instagram_graph'
  displayName = 'Instagram DM (Graph API)'
  platform = 'instagram' as const
  kinds = ['instagram']
}

export const InstagramAdapter = new InstagramAdapterImpl()
