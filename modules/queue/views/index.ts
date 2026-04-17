import { queueJobViews } from './job.views'
import { queueWorkerViews } from './worker.views'

export const allViews = [
  ...queueJobViews,
  ...queueWorkerViews,
]
