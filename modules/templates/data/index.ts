import { carsDealershipTemplate } from './cars_dealership'
import { cafeTemplate } from './cafe'

/**
 * Built-in template starter set. Loaded into `business_templates`
 * on first boot via `TemplatesModule.seed()`. Idempotent on
 * `code` — re-runs leave existing rows alone.
 *
 * Yahya can mint additional templates at runtime via the
 * `template.author` skill; those live in the same table and
 * appear alongside the built-ins in the marketplace.
 */
export const BUILTIN_TEMPLATES = [
  carsDealershipTemplate,
  cafeTemplate,
]
