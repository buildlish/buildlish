import * as path from 'path'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as crypto from 'crypto'
import { spawn } from 'child_process'

/**
 * testWorker — execute a bundled JS test file in a child node
 * process under `node --test`.
 *
 * Why a child process not a Worker thread? Two reasons:
 *   1. Isolation — bad code (infinite loop, process.exit) can't
 *      take down the gateway. A child can be SIGKILL'd cleanly.
 *   2. Compatibility — `node:test` runs naturally as a top-level
 *      script with the --test flag, less ceremony than wiring it
 *      inside a worker context.
 *
 * The bundle gets dumped to `os.tmpdir()/yahya-test-<hash>.mjs`,
 * spawned with a hard timeout, then deleted. TAP output is
 * parsed for pass/fail/skip counts + per-test names.
 *
 * Future: when vitest is detected in the workspace, prefer it
 * (easier UI, snapshot support). For now node:test ships with
 * Node 20+ and needs no extra dep.
 */
export interface RunOptions {
  timeoutMs?: number
}

export interface WorkerResult {
  pass: number
  fail: number
  skip: number
  durationMs: number
  tests: Array<{
    name: string
    file?: string
    status: 'pass' | 'fail' | 'skip'
    durationMs?: number
    error?: { message: string; stack?: string }
  }>
  stdout: string
  stderr: string
}

export async function runBundleInWorker(bundle: string, opts: RunOptions = {}): Promise<WorkerResult> {
  const timeoutMs = opts.timeoutMs ?? 10_000
  const tmpFile = path.join(
    os.tmpdir(),
    `yahya-test-${crypto.randomBytes(8).toString('hex')}.mjs`,
  )
  await fs.writeFile(tmpFile, bundle, 'utf8')

  try {
    const result = await runChild(tmpFile, timeoutMs)
    return result
  } finally {
    fs.unlink(tmpFile).catch(() => null)
  }
}

function runChild(file: string, timeoutMs: number): Promise<WorkerResult> {
  return new Promise((resolve) => {
    const started = Date.now()
    const child = spawn('node', ['--test', '--test-reporter=tap', file], {
      cwd: process.cwd(),
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let killed = false
    const timer = setTimeout(() => {
      killed = true
      child.kill('SIGKILL')
    }, timeoutMs)

    child.stdout?.on('data', (chunk) => { stdout += chunk.toString() })
    child.stderr?.on('data', (chunk) => { stderr += chunk.toString() })

    child.on('exit', () => {
      clearTimeout(timer)
      const parsed = parseTap(stdout)
      resolve({
        ...parsed,
        durationMs: Date.now() - started,
        stdout,
        stderr: killed ? `${stderr}\n[timeout after ${timeoutMs}ms]` : stderr,
      })
    })
  })
}

/**
 * Parse Node's TAP output. We only need a coarse parse:
 *
 *   ok 1 - <name>
 *   not ok 2 - <name>
 *     ---
 *     message: 'expected X'
 *     ...
 *
 * Robustness > strict-tap-compliance — we tolerate variants and
 * miscounts; the user can always re-run.
 */
function parseTap(text: string): { pass: number; fail: number; skip: number; tests: WorkerResult['tests'] } {
  const lines = text.split('\n')
  const tests: WorkerResult['tests'] = []
  let pass = 0, fail = 0, skip = 0
  let pendingTest: any = null

  for (const raw of lines) {
    const line = raw.trim()
    const okMatch = /^ok\s+\d+\s*-\s*(.+?)(\s+#\s*SKIP)?$/.exec(line)
    if (okMatch) {
      if (okMatch[2]) { skip++; tests.push({ name: okMatch[1], status: 'skip' }) }
      else { pass++; tests.push({ name: okMatch[1], status: 'pass' }) }
      pendingTest = null
      continue
    }
    const notOkMatch = /^not ok\s+\d+\s*-\s*(.+)$/.exec(line)
    if (notOkMatch) {
      fail++
      pendingTest = { name: notOkMatch[1], status: 'fail', error: { message: '' } }
      tests.push(pendingTest)
      continue
    }
    if (pendingTest && /^message:/i.test(line)) {
      const msg = line.replace(/^message:\s*/i, '').replace(/^['"]|['"]$/g, '')
      pendingTest.error.message = msg
    }
  }
  return { pass, fail, skip, tests }
}
