import { frameworkViews } from './framework.views'
import { indicatorViews } from './indicator.views'
import { entryViews } from './entry.views'
import { emissionViews } from './emission.views'
import { targetViews } from './target.views'
import { initiativeViews } from './initiative.views'
import { materialityViews } from './materiality.views'
import { reportViews } from './report.views'

export const allEsgViews = [
  ...frameworkViews,
  ...indicatorViews,
  ...entryViews,
  ...emissionViews,
  ...targetViews,
  ...initiativeViews,
  ...materialityViews,
  ...reportViews,
]

export { allEsgViews as allViews }
