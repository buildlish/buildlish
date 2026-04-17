export { cronJobViews } from './cronjob.views'
export { cronLogViews } from './cronlog.views'

import { cronJobViews } from './cronjob.views'
import { cronLogViews } from './cronlog.views'

export const allCronViews = [
  ...cronJobViews,
  ...cronLogViews,
]

export { allCronViews as allViews }
