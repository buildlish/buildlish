import { BaseMetaAdapter } from '@buildlish/module-discuss-meta'

/**
 * MessengerAdapter — Facebook Messenger, inheriting the entire
 * Send API + webhook flow from BaseMetaAdapter. Messenger is the
 * canonical case the base was modelled on, so this subclass only
 * declares identity.
 */
class MessengerAdapterImpl extends BaseMetaAdapter {
  code = 'messenger_graph'
  displayName = 'Facebook Messenger (Graph API)'
  platform = 'messenger' as const
  kinds = ['messenger']
}

export const MessengerAdapter = new MessengerAdapterImpl()
