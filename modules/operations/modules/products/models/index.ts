import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ProductCategory } from './ProductCategory.model'
export { ProductType } from './ProductType.model'
export { AttributeCategory } from './AttributeCategory.model'
export { Attribute } from './Attribute.model'
export { AttributeValue } from './AttributeValue.model'
export { ProductTemplate } from './ProductTemplate.model'
export { TemplateAttributeLine } from './TemplateAttributeLine.model'
export { ProductVariant } from './ProductVariant.model'
export { VariantAttributeValue } from './VariantAttributeValue.model'
export { ProductInstance } from './ProductInstance.model'
export { Uom } from './Uom.model'
export { Pricelist } from './Pricelist.model'
export { PricelistItem } from './PricelistItem.model'

import { ProductCategory } from './ProductCategory.model'
import { ProductType } from './ProductType.model'
import { AttributeCategory } from './AttributeCategory.model'
import { Attribute } from './Attribute.model'
import { AttributeValue } from './AttributeValue.model'
import { ProductTemplate } from './ProductTemplate.model'
import { TemplateAttributeLine } from './TemplateAttributeLine.model'
import { ProductVariant } from './ProductVariant.model'
import { VariantAttributeValue } from './VariantAttributeValue.model'
import { ProductInstance } from './ProductInstance.model'
import { Uom } from './Uom.model'
import { Pricelist } from './Pricelist.model'
import { PricelistItem } from './PricelistItem.model'

export const registerProductsModels = async (): Promise<void> => {
  const models = [
    Uom,
    ProductType,
    ProductCategory,
    AttributeCategory,
    Attribute,
    AttributeValue,
    ProductTemplate,
    TemplateAttributeLine,
    ProductVariant,
    VariantAttributeValue,
    ProductInstance,
    Pricelist,
    PricelistItem,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
