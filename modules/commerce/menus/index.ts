import type { MenuDefinition } from '@buildlish/core'

/**
 * Commerce menu — the canonical tree. Submodules contribute their
 * leaves here following the Pattern A inheritance rule (parent
 * owns the whole tree so the loader's child-pruning doesn't
 * delete sibling entries).
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Storefront',
    code: 'commerce_storefront_root',
    icon: 'shopping-bag',
    sequence: 5,
    children: [
      { name: 'Active carts',     code: 'commerce_carts_active',    model: 'commerce_carts', view_type: 'list', icon: 'shopping-cart', sequence: 10,
        metadata: { defaultDomain: [['state', '=', 'active']] } },
      { name: 'In checkout',      code: 'commerce_carts_checkout',  model: 'commerce_carts', view_type: 'list', icon: 'circle-dashed',  sequence: 20,
        metadata: { defaultDomain: [['state', '=', 'checkout']] } },
      { name: 'Abandoned',        code: 'commerce_carts_abandoned', model: 'commerce_carts', view_type: 'list', icon: 'alert-octagon', sequence: 30,
        metadata: { defaultDomain: [['state', '=', 'abandoned']] } },
      { name: 'Converted',        code: 'commerce_carts_converted', model: 'commerce_carts', view_type: 'list', icon: 'check-circle',  sequence: 40,
        metadata: { defaultDomain: [['state', '=', 'converted']] } },
      { name: 'All carts',        code: 'commerce_carts_all',       model: 'commerce_carts', view_type: 'list', icon: 'list',         sequence: 50 },
      { name: 'Cart lines',       code: 'commerce_cart_lines',      model: 'commerce_cart_lines',     view_type: 'list', icon: 'package',     sequence: 60 },
      { name: 'Reservations',     code: 'commerce_reservations',    model: 'commerce_cart_reservations', view_type: 'list', icon: 'lock',     sequence: 70 },
    ],
  },
  {
    name: 'Promotions',
    code: 'commerce_promotions_root',
    icon: 'tag',
    sequence: 10,
    children: [
      { name: 'All promotions', code: 'commerce_promotions_all',  model: 'commerce_promotions',      view_type: 'list', icon: 'percent',      sequence: 10 },
      { name: 'Rules',          code: 'commerce_promotion_rules', model: 'commerce_promotion_rules', view_type: 'list', icon: 'filter',       sequence: 20 },
      { name: 'Usage history',  code: 'commerce_promotion_uses',  model: 'commerce_promotion_uses',  view_type: 'list', icon: 'history',      sequence: 30 },
    ],
  },
  {
    name: 'Channels & regions',
    code: 'commerce_channels_root',
    icon: 'globe',
    sequence: 20,
    children: [
      { name: 'Sales channels',  code: 'commerce_sales_channels',  model: 'commerce_sales_channels',  view_type: 'list', icon: 'plug',    sequence: 10 },
      { name: 'Channel products', code: 'commerce_channel_products', model: 'commerce_channel_products', view_type: 'list', icon: 'package-2', sequence: 20 },
      { name: 'Regions',         code: 'commerce_regions',         model: 'commerce_regions',         view_type: 'list', icon: 'map-pin', sequence: 30 },
      { name: 'Region countries', code: 'commerce_region_countries', model: 'commerce_region_countries', view_type: 'list', icon: 'flag',  sequence: 40 },
      { name: 'Currencies',      code: 'commerce_currencies',      model: 'commerce_currencies',      view_type: 'list', icon: 'banknote', sequence: 50 },
      { name: 'Tax rates',       code: 'commerce_tax_rates',       model: 'commerce_tax_rates',       view_type: 'list', icon: 'receipt', sequence: 60 },
    ],
  },
  {
    name: 'Payments & shipping',
    code: 'commerce_providers_root',
    icon: 'credit-card',
    sequence: 30,
    children: [
      { name: 'Payment sessions',  code: 'commerce_payment_sessions',  model: 'commerce_payment_sessions',  view_type: 'list', icon: 'receipt-text', sequence: 10 },
      { name: 'Shipping options',  code: 'commerce_shipping_options',  model: 'commerce_shipping_options',  view_type: 'list', icon: 'truck',        sequence: 20 },
      { name: 'Provider configs',  code: 'commerce_provider_configs',  model: 'commerce_provider_configs',  view_type: 'list', icon: 'sliders',      sequence: 30 },
    ],
  },
  {
    name: 'Gift cards',
    code: 'commerce_gift_cards_root',
    icon: 'gift',
    sequence: 40,
    children: [
      { name: 'All gift cards',  code: 'commerce_gift_cards_all',         model: 'commerce_gift_cards',             view_type: 'list', icon: 'list',         sequence: 10 },
      { name: 'Active',          code: 'commerce_gift_cards_active',      model: 'commerce_gift_cards',             view_type: 'list', icon: 'check-circle', sequence: 20,
        metadata: { defaultDomain: [['status', 'in', ['active', 'partially_redeemed']]] } },
      { name: 'Redemptions',     code: 'commerce_gift_card_redemptions',  model: 'commerce_gift_card_redemptions',  view_type: 'list', icon: 'history',      sequence: 30 },
    ],
  },
  {
    name: 'Returns (RMA)',
    code: 'commerce_returns_root',
    icon: 'rotate-ccw',
    sequence: 50,
    children: [
      { name: 'Open returns',   code: 'commerce_returns_open',     model: 'commerce_returns',        view_type: 'list', icon: 'alert-circle', sequence: 10,
        metadata: { defaultDomain: [['state', 'in', ['requested', 'approved', 'received']]] } },
      { name: 'All returns',    code: 'commerce_returns_all',      model: 'commerce_returns',        view_type: 'list', icon: 'list',         sequence: 20 },
      { name: 'Return lines',   code: 'commerce_return_lines',     model: 'commerce_return_lines',   view_type: 'list', icon: 'package',      sequence: 30 },
      { name: 'Return reasons', code: 'commerce_return_reasons',   model: 'commerce_return_reasons', view_type: 'list', icon: 'flag',         sequence: 40 },
    ],
  },
  {
    name: 'Customer portal',
    code: 'commerce_portal_root',
    icon: 'user-circle',
    sequence: 60,
    children: [
      { name: 'Preview', code: 'commerce_customer_portal', icon: 'sparkles', sequence: 0,
        metadata: { component: 'commerce_customer_portal', fullPage: true } },
    ],
  },
  {
    name: 'Customer groups',
    code: 'commerce_customer_groups_root',
    icon: 'users-round',
    sequence: 65,
    children: [
      { name: 'Groups',      code: 'commerce_customer_groups',             model: 'commerce_customer_groups',             view_type: 'list', icon: 'users',         sequence: 10 },
      { name: 'Memberships', code: 'commerce_customer_group_memberships',  model: 'commerce_customer_group_memberships',  view_type: 'list', icon: 'user-plus',     sequence: 20 },
    ],
  },
  {
    name: 'Subscriptions',
    code: 'commerce_subscriptions_root',
    icon: 'repeat',
    sequence: 70,
    children: [
      { name: 'Plans',         code: 'commerce_subscription_plans',    model: 'commerce_subscription_plans',    view_type: 'list', icon: 'layout-template', sequence: 10 },
      { name: 'Subscriptions', code: 'commerce_subscriptions',          model: 'commerce_subscriptions',          view_type: 'list', icon: 'check-circle',    sequence: 20 },
      { name: 'Cycle history', code: 'commerce_subscription_cycles',    model: 'commerce_subscription_cycles',    view_type: 'list', icon: 'history',         sequence: 30 },
    ],
  },
  {
    name: 'Import / export',
    code: 'commerce_io_root',
    icon: 'database',
    sequence: 80,
    children: [
      { name: 'Import wizard', code: 'commerce_import_wizard', icon: 'upload', sequence: 0,
        metadata: { component: 'commerce_import_wizard', fullPage: true } },
      { name: 'Job history',   code: 'commerce_import_jobs',   model: 'commerce_import_jobs',  view_type: 'list', icon: 'history', sequence: 10 },
    ],
  },
  {
    name: 'Translations',
    code: 'commerce_translations_root',
    icon: 'languages',
    sequence: 85,
    children: [
      { name: 'All translations', code: 'commerce_content_translations', model: 'commerce_content_translations', view_type: 'list', icon: 'list', sequence: 10 },
    ],
  },
]

export default menus
