#!/usr/bin/env node
// Thin launcher so `npx @buildlish/mcp` works once the package is
// linked into a workspace. In dev, run the source via tsx; in a
// published/built install, run the compiled dist.
const path = require('path')
const fs = require('fs')

const distEntry = path.join(__dirname, '..', 'dist', 'index.js')
const srcEntry = path.join(__dirname, '..', 'src', 'index.ts')

if (fs.existsSync(distEntry)) {
  require(distEntry)
} else if (fs.existsSync(srcEntry)) {
  // Fall back to tsx for dev usage when dist/ hasn't been built.
  require('child_process').spawnSync(
    process.execPath,
    [require.resolve('tsx/cli'), srcEntry],
    { stdio: 'inherit' },
  )
} else {
  console.error('buildlish-mcp: no entry point found (looked for dist/ and src/)')
  process.exit(1)
}
