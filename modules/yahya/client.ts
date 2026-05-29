/**
 * @buildlish/module-yahya/client — browser-safe exports.
 *
 * The top-level barrel (./index.ts) is server-side: it pulls in the
 * Yahya messaging gateway (Express router, channel adapters, model
 * registrations). Importing that from a Vite bundle crashes the page.
 *
 * This file re-exports ONLY the React components, hooks, and shared
 * types the host shell needs to render Yahya surfaces:
 *
 *   import { YahyaChatSurface, ModeSwitcher, useYahyaMode } from '@buildlish/module-yahya/client'
 */
export { YahyaChatSurface } from './components/shell/YahyaChatSurface'
export { ModeSwitcher } from './components/shell/ModeSwitcher'
export { useYahyaMode } from './hooks/useYahyaMode'
export type { YahyaMode } from './hooks/useYahyaMode'
