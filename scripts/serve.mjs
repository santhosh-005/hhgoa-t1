/**
 * Starts `next start`, waits for it to answer, runs a command against it, then
 * shuts it down. Keeps a stale server from ever serving a stale build to the
 * screenshot harness.
 *
 *   node scripts/serve.mjs node scripts/shoot.mjs
 */

import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

/**
 * Always claim a fresh port.
 *
 * Binding to a fixed 3000 silently measured somebody else's dev server when one
 * was already running — the health check passed, the screenshots came from the
 * wrong build, and the bundle numbers were dev numbers. Asking the OS for a
 * free port makes that impossible.
 */
async function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

const PORT = process.env.PORT ?? String(await freePort());
const BASE = `http://localhost:${PORT}`;

const server = spawn('npx', ['next', 'start', '-p', PORT], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: process.env,
});

let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

const stop = () => {
  if (!server.killed) server.kill('SIGTERM');
};
process.on('exit', stop);
process.on('SIGINT', () => {
  stop();
  process.exit(130);
});

async function waitForServer(timeoutMs = 40_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`server exited early:\n${serverLog}`);
    try {
      const response = await fetch(BASE, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`server never became ready:\n${serverLog}`);
}

await waitForServer();
console.log(`server ready on ${BASE}\n`);

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.log('no command given; server stays up until you Ctrl-C');
} else {
  const child = spawn(command, [...args, BASE], { stdio: 'inherit' });
  const code = await new Promise((resolve) => child.on('exit', resolve));
  stop();
  if (serverLog.includes('[publish] failed')) {
    console.log('\n--- server errors ---\n' + serverLog);
  }
  process.exit(code ?? 0);
}
