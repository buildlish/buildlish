export { blogcategoryViews } from './blogcategory.views'
export { blogtagViews } from './blogtag.views'

import { blogcategoryViews } from './blogcategory.views'
import { blogtagViews } from './blogtag.views'

export const allBlogViews = [
  ...blogcategoryViews,
  ...blogtagViews,
]

export { allBlogViews as allViews }
