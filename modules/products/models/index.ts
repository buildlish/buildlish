import { ModelRegistry } from '@buildlish/core'

export { Product } from './Product.model'
export { ProductCategory } from './ProductCategory.model'
export { Uom } from './Uom.model'
export { Pricelist } from './Pricelist.model'
export { PricelistItem } from './PricelistItem.model'

import { Product } from './Product.model'
import { ProductCategory } from './ProductCategory.model'
import { Uom } from './Uom.model'
import { Pricelist } from './Pricelist.model'
import { PricelistItem } from './PricelistItem.model'

export const registerProductsModels = async (): Promise<void> => {
  ModelRegistry.register(Uom.getTableName(), Uom)
  ModelRegistry.register(ProductCategory.getTableName(), ProductCategory)
  ModelRegistry.register(Product.getTableName(), Product)
  ModelRegistry.register(Pricelist.getTableName(), Pricelist)
  ModelRegistry.register(PricelistItem.getTableName(), PricelistItem)
}
