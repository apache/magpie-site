import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const containerPort = '3000';

// Only Chromium runs in the container: the official Playwright image, driven
// through `playwright run-server`. The build, its server and the tests stay on
// the host, so a sandboxed agent can run the suite without the macOS sandbox
// having to let Chromium register its Mach services, and without excluding the
// test command from the sandbox. The repository's own playwright-core is
// mounted read-only, so the server always matches the client exactly.
export function containerRunArgs({ version, name, coreDir }) {
  return ['run', '--detach', '--rm', '--init', '--name', name, '--user', 'pwuser',
    '--publish', `127.0.0.1::${containerPort}`,
    '--volume', `${coreDir}:/pw/playwright-core:ro`,
    `mcr.microsoft.com/playwright:v${version}-noble`,
    'node', '/pw/playwright-core/cli.js', 'run-server', '--port', containerPort, '--host', '0.0.0.0'];
}

async function waitForServer(cli, name, timeoutMs = 60000) {
  for (const start = Date.now(); Date.now() - start < timeoutMs; await new Promise(ok => setTimeout(ok, 250))) {
    const { stdout, stderr } = await execFileAsync(cli, ['logs', name]);
    if ((stdout + stderr).includes('Listening on ')) return;
  }
  throw new Error(`The browser container ${name} did not start its server within ${timeoutMs / 1000}s`);
}

export async function startBrowserContainer({ name, cli = process.env.MAGPIE_CONTAINER_CLI || 'docker' }) {
  const coreDir = resolve('node_modules/playwright-core');
  const { version } = JSON.parse(await readFile(resolve(coreDir, 'package.json'), 'utf8'));
  await execFileAsync(cli, containerRunArgs({ version, name, coreDir }));
  const stop = () => execFileAsync(cli, ['stop', name]).catch(() => {});
  try {
    const { stdout } = await execFileAsync(cli, ['port', name, `${containerPort}/tcp`]);
    const port = stdout.trim().split('\n')[0].split(':').pop();
    await waitForServer(cli, name);
    console.log(`Chromium ${version} runs in container ${name}, reached on 127.0.0.1:${port}`);
    // '<loopback>' tunnels the browser's 127.0.0.1 back to this host, so the
    // container reaches the test server without any network of its own.
    return { env:{ PW_TEST_CONNECT_WS_ENDPOINT:`ws://127.0.0.1:${port}/`, PW_TEST_CONNECT_EXPOSE_NETWORK:'<loopback>' }, stop };
  } catch (error) { await stop(); throw error; }
}
