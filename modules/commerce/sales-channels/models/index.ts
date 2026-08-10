import { ModelRegistry } from '@buildlish/core'
import { SalesChannel } from './SalesChannel.model'
import { ChannelProduct } from './ChannelProduct.model'

export { SalesChannel, ChannelProduct }

export async function registerSalesChannelModels(): Promise<void> {
  ModelRegistry.register('commerce_sales_channels',   SalesChannel)
  ModelRegistry.register('commerce_channel_products', ChannelProduct)
}
