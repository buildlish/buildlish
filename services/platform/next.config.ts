import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Proxy API calls to the main buildlish server
  async rewrites() {
    const gateway = process.env.GATEWAY_URL || 'http://localhost:3000'
    return [
      // Gateway APIs (modules, tenants, auth, admin)
      { source: '/api/v1/:path*', destination: `${gateway}/api/v1/:path*` },
      { source: '/api/auth/:path*', destination: `${gateway}/api/auth/:path*` },
      { source: '/api/modules', destination: `${gateway}/api/modules` },
      { source: '/api/modules/:path*', destination: `${gateway}/api/modules/:path*` },
      { source: '/api/admin/:path*', destination: `${gateway}/api/admin/:path*` },
    ]
  },
}

export default nextConfig
