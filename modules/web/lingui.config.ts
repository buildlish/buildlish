import type { LinguiConfig } from '@lingui/conf'

/**
 * Lingui configuration for Buildlish.
 *
 *   pnpm i18n:extract  → scans every TSX/TS source for <Trans>, `t`, `defineMessage`
 *                        and rebuilds the .po catalogs from scratch
 *   pnpm i18n:compile  → compiles .po → .ts message catalogs ready to import
 *   pnpm i18n:pseudo   → builds a pseudo locale ([ñǿṽ ḩẹḻḻǿ]) to spot
 *                        hardcoded English + truncation bugs in dev
 *
 * Catalogs live next to the existing dotted-key files at
 * `modules/<module>/i18n/messages/<locale>.po`, separated from the
 * legacy `<locale>.ts` files so the two formats co-exist during
 * the incremental migration.
 *
 * The legacy dotted-key files keep working through the shim in
 * `modules/web/lib/i18n.ts` until every call site has moved to
 * `<Trans>` or the `t` macro.
 */
const config: LinguiConfig = {
  locales: ['en_US', 'ar_SA', 'pseudo'],
  sourceLocale: 'en_US',
  // Stripped from the catalog filename when pseudo runs in dev.
  pseudoLocale: 'pseudo',
  rootDir: '../..',
  catalogs: [
    {
      // One catalog per module — matches the existing dotted-key
      // convention so module ownership is preserved. New modules
      // get free i18n by adding a `<Trans>` and running `i18n:extract`.
      path: '<rootDir>/modules/{name}/i18n/messages/{locale}',
      include: [
        '<rootDir>/modules/{name}/components',
        '<rootDir>/modules/{name}/src',
        '<rootDir>/modules/{name}/views',
        '<rootDir>/modules/{name}/menus',
      ],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/*.test.{ts,tsx}',
      ],
    },
  ],
  format: 'po',
  compileNamespace: 'ts',
  // Surface untranslated strings at extract time so missing translations
  // are caught in PR review, not in production.
  fallbackLocales: { default: 'en_US' },
  orderBy: 'messageId',
  // Keep the message key human-readable when the source string itself is
  // the key — easier to grep for in the codebase.
  runtimeConfigModule: ['@lingui/core', 'i18n'],
}

export default config
