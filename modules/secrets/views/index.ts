export { secretViews } from './secret.views'
export { secretvaultViews } from './secretvault.views'
export { secretshareViews } from './secretshare.views'
export { secretaccesslogViews } from './secretaccesslog.views'
export { encryptionkeyViews } from './encryptionkey.views'

import { secretViews } from './secret.views'
import { secretvaultViews } from './secretvault.views'
import { secretshareViews } from './secretshare.views'
import { secretaccesslogViews } from './secretaccesslog.views'
import { encryptionkeyViews } from './encryptionkey.views'

export const allSecretsViews = [
  ...secretViews,
  ...secretvaultViews,
  ...secretshareViews,
  ...secretaccesslogViews,
  ...encryptionkeyViews,
]

export { allSecretsViews as allViews }
