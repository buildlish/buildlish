import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    // app.buildlish.com talks to the Buildlish platform API via a thin
    // BFF inside this Next.js app. Module code is imported as ESM from
    // the workspace; ensure Next transpiles it (TypeScript source).
    externalDir: true,
  },
  transpilePackages: ['@buildlish/module-platform'],
}

export default nextConfig
