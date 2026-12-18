import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { checkBuilt } from './check-built.mjs';
import { serveBuild } from './server.mjs';
import { startBrowserContainer } from './browser-container.mjs';
import { assignShard, listedTests, parseShard, testKey, testListFile } from './shard.mjs';

// With no option: build, audit, serve and test one fresh isolated build.
// CI splits that in two so the build and its audit run once, not per shard:
//   --prepare=DIR   build and audit into DIR, write its manifest, run no tests;
//   --prebuilt=DIR  serve the build that --prepare left in DIR and test it.
//   --balanced-shard=I/N  run the I-th of N round-robin shards (see shard.mjs)
//                   instead of Playwright's contiguous --shard.
//   --select=FILE   run only the tests FILE lists, one per line in the
//                   --test-list format (select-tests.mjs writes it); with
//                   --balanced-shard, only those are dealt out.
//   --container     run Chromium in the official Playwright image (see
//                   browser-container.mjs); everything else stays on the host.
// Every other argument goes to Playwright.
const ownOptions = ['prepare', 'prebuilt', 'balanced-shard', 'select'];
const option = name => process.argv.slice(2).find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const prepare = option('prepare'), prebuilt = option('prebuilt'), balancedShard = option('balanced-shard'), select = option('select');
const container = process.argv.slice(2).includes('--container');
if (prepare && prebuilt) throw new Error('Use --prepare or --prebuilt, not both.');
const playwrightArgs = process.argv.slice(2).filter(arg => arg !== '--container' && !ownOptions.some(name => arg.startsWith(`--${name}=`)));
if (balancedShard && playwrightArgs.some(arg => arg.startsWith('--shard'))) throw new Error('Use --balanced-shard or --shard, not both.');

function run(args, env = {}, { capture = false } = {}) {
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, args, { stdio:capture ? ['ignore', 'pipe', 'inherit'] : 'inherit', env:{ ...process.env, ASTRO_TELEMETRY_DISABLED:'1', ...env } });
    let stdout = '';
    child.stdout?.on('data', chunk => { stdout += chunk; });
    child.on('error', fail);
    child.on('exit', code => code === 0 ? ok(stdout) : fail(new Error(args[0] + ' exited ' + code)));
  });
}

async function buildAndAudit(dir, token) {
  await mkdir(dir, { recursive:true });
  await run(['node_modules/astro/bin/astro.mjs', 'build', '--force', '--outDir', dir], {MAGPIE_CACHE_DIR:resolve('node_modules/.cache', `magpie-quality-${token}`)});
  const { pages } = await checkBuilt(process.cwd(), dir, { allowVersionTargets: true });
  const manifest = resolve(dir, 'quality-routes.json');
  await writeFile(manifest, JSON.stringify({ token, pages }));
  return manifest;
}

let dir, token, manifest;
if (prebuilt) {
  dir = resolve(prebuilt);
  manifest = resolve(dir, 'quality-routes.json');
  ({ token } = JSON.parse(await readFile(manifest, 'utf8')));
} else {
  token = randomUUID();
  dir = prepare ? resolve(prepare) : resolve('.builds', token);
  manifest = await buildAndAudit(dir, token);
  if (prepare) { console.log('Prepared an audited build for the browser suites: ' + dir + ' (' + token + ')'); process.exit(0); }
}
const { server, url } = await serveBuild(dir, token);
console.log('Testing ' + (prebuilt ? 'a prepared build' : 'a fresh isolated build') + ': ' + url + ' (' + token + ')');
const testEnv = { MAGPIE_TEST_URL:url, MAGPIE_TEST_MANIFEST:manifest, MAGPIE_TEST_TOKEN:token };
const playwright = 'node_modules/@playwright/test/cli.js';
let browser;
try {
  if (container) {
    browser = await startBrowserContainer({ name:`magpie-site-browser-${token.slice(0, 8)}` });
    Object.assign(testEnv, browser.env);
  }
  let selection = [];
  if (balancedShard || select) {
    const shard = balancedShard ? parseShard(balancedShard) : { current:1, total:1 };
    const listing = JSON.parse(await run([playwright, 'test', '--list', '--reporter=json', ...playwrightArgs], testEnv, { capture:true }));
    let tests = listedTests(listing);
    if (select) {
      // A selected test the suite no longer lists would be dropped silently.
      const wanted = new Set((await readFile(select, 'utf8')).split('\n').filter(Boolean));
      tests = tests.filter(test => wanted.delete(testKey(test)));
      if (wanted.size) throw new Error(`${select} selects ${wanted.size} test(s) the suite does not list, e.g. ${[...wanted][0]}`);
    }
    tests = assignShard(tests, shard);
    if (tests.length) {
      const listFile = resolve('.builds', `shard-${shard.current}-of-${shard.total}-${token}.txt`);
      await mkdir(resolve('.builds'), { recursive:true });
      await writeFile(listFile, testListFile(tests));
      selection = ['--test-list', listFile];
      // A line that Playwright cannot match to a test is skipped silently, so
      // check that the list selects exactly the tests this shard was dealt.
      const selected = listedTests(JSON.parse(await run([playwright, 'test', '--list', '--reporter=json', ...selection, ...playwrightArgs], testEnv, { capture:true })));
      const keys = list => list.map(testKey).sort().join('\n');
      if (keys(selected) !== keys(tests)) throw new Error(`Balanced shard ${shard.current} of ${shard.total}: ${listFile} selects ${selected.length} test(s), not the ${tests.length} it lists`);
      console.log(`${select ? `Selected by ${select}, ` : ''}balanced shard ${shard.current} of ${shard.total}: ${tests.length} test(s), listed in ${listFile}`);
    } else {
      console.log('No tests selected; nothing to run');
      selection = null;
    }
  }
  if (selection) await run([playwright, 'test', ...selection, ...playwrightArgs], testEnv);
} finally {
  await browser?.stop();
  await new Promise(ok => server.close(ok));
}
