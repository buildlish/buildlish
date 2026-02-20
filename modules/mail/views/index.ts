export { mailMessageViews } from './mailmessage.views'
export { channelViews } from './channel.views'

import { mailMessageViews } from './mailmessage.views'
import { channelViews } from './channel.views'

export const allMailViews = [...mailMessageViews, ...channelViews]

export { allMailViews as allViews }
