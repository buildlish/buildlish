import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
const backendPort = process.env.PORT || '3000'
const backendTarget = `http://localhost:${backendPort}`

/**
 * Resolves bare imports from sibling modules (pulled in via import.meta.glob)
 * as if they came from the web module, where all frontend deps are installed.
 */
function monorepoResolve(): Plugin {
  return {
    name: 'monorepo-resolve',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || source[0] === '.' || source[0] === '/' || source[0] === '\0') return null
      // Only handle imports from sibling modules, not from web itself
      if (!importer.includes('/modules/') || importer.includes('/modules/web/')) return null
      // Re-resolve as if the import came from web module
      const fakeImporter = path.resolve(__dirname, 'index.tsx')
      const result = await this.resolve(source, fakeImporter, { ...options, skipSelf: true })
      return result
    }
  }
}

export default defineConfig({
  plugins: [
    monorepoResolve(),
    // @vitejs/plugin-react runs babel on every TSX file. Adding
    // Lingui's macro plugin here is the cheapest way to enable
    // `<Trans>` and the `t` macro across the codebase — no extra
    // bundler step, no esbuild fork, just one babel transform per
    // source file that contains a macro call.
    react({
      babel: {
        plugins: ['@lingui/babel-plugin-lingui-macro'],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
      "@website": path.resolve(__dirname, "../website"),
      "@mail": path.resolve(__dirname, "../mail"),
    },
  },
  css: {
    postcss: './postcss.config.js',
  },
  server: {
    port: 5174,
    open: false,
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/socket.io': {
        target: backendTarget,
        changeOrigin: true,
        ws: true,
      },
    },
    fs: {
      // Allow import.meta.glob to access sibling module i18n files
      allow: [path.resolve(__dirname, '..')]
    }
  },
  build: {
    outDir: 'dist/client',
  }
})
