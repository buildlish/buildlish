import { ModelRegistry } from '@buildlish/core'
import { CustomerGroup } from './CustomerGroup.model'
import { CustomerGroupMembership } from './CustomerGroupMembership.model'

export { CustomerGroup, CustomerGroupMembership }

export async function registerCustomerGroupModels(): Promise<void> {
  ModelRegistry.register('commerce_customer_groups',             CustomerGroup)
  ModelRegistry.register('commerce_customer_group_memberships',  CustomerGroupMembership)
}
