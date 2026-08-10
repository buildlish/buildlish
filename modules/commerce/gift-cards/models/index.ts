import { ModelRegistry } from '@buildlish/core'
import { GiftCard } from './GiftCard.model'
import { GiftCardRedemption } from './GiftCardRedemption.model'

export { GiftCard, GiftCardRedemption }

export async function registerGiftCardModels(): Promise<void> {
  ModelRegistry.register('commerce_gift_cards',             GiftCard)
  ModelRegistry.register('commerce_gift_card_redemptions',  GiftCardRedemption)
}
