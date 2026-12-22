// Which browser tests a pull request needs, from what it changes.
//
// Most of the suite is one test per built page ("responsive and accessible
// <route>"), and most pages are docs synced from apache/magpie, which a pull
// request here rarely changes. So the choice is made from the built site, not
// from a hand-kept map of sources to tests: the site job builds the pull
// request's base as well as its head (the build is deterministic and takes
// seconds), and compares them file by file.
//
//   - A test tagged with `route` annotations (see site.spec.mjs) checks only
//     those pages. It runs when the output of one of them changed: the page
//     itself, or a file it references, followed through CSS and JS to the
//     files they reference. fixtures.mjs fails a tagged test that opens a
//     page it does not declare, so a tag cannot silently hide a dependency.
//   - Every other test runs when any output changed.
//   - A spec runs in full when it, a module it imports, or a source file it
//     names (checkers.spec.mjs reads CSS straight from src/) changed.
//   - Everything runs when the result cannot be trusted: outside a pull
//     request, when the base did not build, when the harness that runs the
//     tests changed, or when a changed output is referenced by no page, so
//     that what it affects is unknown.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { appendFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listedTests, testKey } from './shard.mjs';

// Changes to these change how every test runs. A path ending in "/" covers
// the directory.
export const HARNESS_FILES = [
  'playwright.config.mjs',
  'scripts/quality/browser.mjs',
  'scripts/quality/browser-container.mjs',
  'scripts/quality/select-tests.mjs',
  'scripts/quality/server.mjs',
  'scripts/quality/shard.mjs',
  '.github/workflows/browser-tests.yml',
  '.github/actions/playwright-chromium/',
];
// The browser, its driver and the accessibility rules: a bump changes every
// test's result without changing a byte of the site.
export const HARNESS_PACKAGES = ['@playwright/test', 'playwright', 'playwright-core', '@axe-core/playwright', 'axe-core'];
// Outputs that no page renders, read by crawlers and agents. A change to them
// alone runs the tests without route tags, which is where any check of them
// belongs, but no route's tests.
const METADATA = /^(?:sitemap-[^/]+\.xml|robots\.txt|llms(?:-full)?\.txt|versions\.json)$/;
// Written by the build's audit, with a token that differs on every build.
const IGNORED = new Set(['quality-routes.json']);
const TEXT = /\.(?:html|css|js|mjs|json|xml|txt|svg|webmanifest)$|(?:^|\/)\.htaccess$/;

const inside = (file, entries) => entries.some(entry => entry.endsWith('/') ? file.startsWith(entry) : file === entry);

// Astro numbers each island with a uid derived from the source file's
// absolute path, so the same page built from two checkouts differs in it
// alone. It is an opaque id: nothing renders or styles by it.
export function normalizeOutput(file, content) {
  if (!file.endsWith('.html')) return content;
  return Buffer.from(content.toString('utf8').replace(/(<astro-island\b[^>]*?\buid=")[^"]*"/g, '$1"'));
}

const digest = (file, content) => createHash('sha256').update(normalizeOutput(file, content)).digest('hex');

// `base` and `head` map each output file to its content. Returns the files
// the head added or changed, and the ones it removed.
export function compareOutputs(base, head) {
  const changed = [], removed = [];
  for (const [file, content] of head) {
    if (IGNORED.has(file)) continue;
    if (!base.has(file) || digest(file, base.get(file)) !== digest(file, content)) changed.push(file);
  }
  for (const file of base.keys()) if (!IGNORED.has(file) && !head.has(file)) removed.push(file);
  return { changed:changed.sort(), removed:removed.sort() };
}

// What each text output refers to: an absolute or relative path to another
// output, or the name of a hashed asset (Vite's chunks import each other by
// relative name). Generous on purpose: an extra edge only runs an extra test.
export function references(outputs) {
  const hashed = new Map();
  for (const file of outputs.keys()) if (file.startsWith('_astro/')) hashed.set(posix.basename(file), file);
  const edges = new Map();
  for (const [file, content] of outputs) {
    if (!TEXT.test(file)) continue;
    const targets = new Set();
    for (const [token] of content.toString('utf8').matchAll(/[\w@%~.\-/]+\.[A-Za-z0-9]{1,12}/g)) {
      let path = token;
      try { path = decodeURIComponent(token); } catch { /* not encoded */ }
      const candidates = [path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(file), path), hashed.get(posix.basename(path))];
      for (const candidate of candidates) if (candidate && candidate !== file && outputs.has(candidate)) targets.add(candidate);
    }
    edges.set(file, targets);
  }
  return edges;
}

function closure(start, edges) {
  const seen = new Set([start]), queue = [start];
  while (queue.length) for (const next of edges.get(queue.pop()) ?? []) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  return seen;
}

// The routes whose page or referenced files changed, and the changed outputs
// no page reaches. `pages` is the build manifest's [{ file, route }].
export function affectedRoutes({ pages, changed, removed, edges }) {
  const changedSet = new Set(changed), reached = new Set(), routes = new Set();
  for (const { file, route } of pages) {
    const hits = [...closure(file, edges)].filter(f => changedSet.has(f));
    if (hits.length) routes.add(route);
    for (const hit of hits) reached.add(hit);
  }
  // A removed hashed asset is a renamed one: its content changed, so its name
  // did, and the pages using it reference the new name. Nothing can reach the
  // old name. A removed file with a stable name could still be requested by
  // a name built at runtime.
  const unreached = [...changed.filter(f => !reached.has(f)), ...removed.filter(f => !f.startsWith('_astro/'))];
  return {
    routes,
    metadata:unreached.filter(f => METADATA.test(f)),
    unattributed:unreached.filter(f => !METADATA.test(f)),
  };
}

// The relative modules a test file imports, read with `read(path)`, and the
// modules they import in turn. Paths are repository-relative.
export function importClosure(file, read) {
  const seen = new Set([file]), queue = [file];
  while (queue.length) {
    const current = queue.pop();
    const source = read(current);
    if (source === undefined) continue;
    for (const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = posix.normalize(posix.join(posix.dirname(current), match[1]));
      if (!seen.has(target)) { seen.add(target); queue.push(target); }
    }
  }
  return seen;
}

// Whether a test file depends on a changed source file: it or a module it
// imports changed, or one of them names the changed file in a string.
export function specTouched(file, changedSources, read) {
  const modules = importClosure(file, read);
  return changedSources.some(changed => modules.has(changed) || [...modules].some(module => {
    const source = read(module) ?? '';
    return ['\'', '"', '`'].some(quote => source.includes(quote + changed + quote));
  }));
}

// Whether a version of any harness package differs between two lockfiles.
export function harnessPackagesChanged(baseLock, headLock) {
  const version = (lock, name) => lock?.packages?.[`node_modules/${name}`]?.version;
  return HARNESS_PACKAGES.filter(name => version(baseLock, name) !== version(headLock, name));
}

// Everything, with the reason, or null when a selection can be trusted.
export function runEverything({ pullRequest, baseBuilt, changedSources, harnessPackages, unattributed }) {
  if (!pullRequest) return 'not a pull request';
  if (!baseBuilt) return 'the pull request\'s base did not build';
  const harness = changedSources.filter(file => inside(file, HARNESS_FILES));
  if (harness.length) return `the test harness changed: ${harness.join(', ')}`;
  if (harnessPackages.length) return `the browser or test packages changed: ${harnessPackages.join(', ')}`;
  if (unattributed.length) return `outputs that no page references changed: ${unattributed.slice(0, 5).join(', ')}${unattributed.length > 5 ? ', …' : ''}`;
  return null;
}

// The listed tests (shard.mjs's listedTests, with repository-relative files)
// the pull request needs. Returns each kept test with why it was kept.
export function selectTests(tests, { everything, touchedFiles, outputChanged, routes }) {
  const kept = [];
  for (const test of tests) {
    let reason = null;
    if (everything) reason = 'everything';
    else if (touchedFiles.has(test.specFile) || touchedFiles.has(test.file)) reason = 'its spec changed';
    else if (test.routes.length) { if (test.routes.some(route => routes.has(route))) reason = 'its page changed'; }
    else if (outputChanged) reason = 'the site changed';
    if (reason) kept.push({ test, reason });
  }
  return kept;
}

// How many shards for `count` tests: a runner runs four at a time, and a shard
// costs about a minute of setup, so a few tests need one.
export function shardCount(count, { perShard = 100, max = 4 } = {}) {
  return Math.max(count ? 1 : 0, Math.min(max, Math.ceil(count / perShard)));
}

// The site job's command:
//   node scripts/quality/select-tests.mjs --head=DIR [--base=DIR --base-ref=REF] --out=FILE [--everything=REASON]
// DIR is a build that browser.mjs --prepare left (with its manifest); --base
// is the base's build, absent when it failed; REF is the base commit. Writes
// the selected tests to FILE in the --test-list format browser.mjs --select
// reads, `count` and `shards` (a matrix list) to $GITHUB_OUTPUT, and why to
// the job summary.
async function main() {
  const option = name => process.argv.slice(2).find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const head = option('head'), baseDir = option('base'), baseRef = option('base-ref'), out = option('out'), forced = option('everything');
  if (!head || !out) throw new Error('--head and --out are required');
  const git = (...args) => {
    const result = spawnSync('git', args, { encoding:'utf8', maxBuffer:64 * 1024 * 1024 });
    if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr.trim()}`);
    return result.stdout;
  };
  const outputs = async dir => {
    const files = new Map();
    for (const entry of await readdir(dir, { recursive:true, withFileTypes:true })) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      files.set(relative(dir, path).split('\\').join('/'), await readFile(path));
    }
    return files;
  };

  const manifestPath = resolve(head, 'quality-routes.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const listing = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--list', '--reporter=json'], {
    encoding:'utf8', maxBuffer:64 * 1024 * 1024, stdio:['ignore', 'pipe', 'inherit'],
    env:{ ...process.env, MAGPIE_TEST_MANIFEST:manifestPath, MAGPIE_TEST_TOKEN:manifest.token, MAGPIE_TEST_URL:'http://127.0.0.1:9' },
  });
  if (listing.status !== 0) throw new Error('listing the suite failed');
  const report = JSON.parse(listing.stdout);
  const tests = listedTests(report);
  const repoPath = file => relative(process.cwd(), join(report.config.rootDir, file)).split('\\').join('/');

  const summary = [];
  let everything = forced ?? null, routes = new Set(), touchedFiles = new Set(), outputChanged = false;
  if (!everything) {
    const baseBuilt = Boolean(baseDir && existsSync(resolve(baseDir, 'index.html')));
    const changedSources = baseRef ? git('diff', '--name-only', '--no-renames', baseRef, 'HEAD').split('\n').filter(Boolean) : [];
    const lock = text => { try { return JSON.parse(text); } catch { return null; } };
    const harnessPackages = changedSources.includes('package-lock.json')
      ? harnessPackagesChanged(lock(git('show', `${baseRef}:package-lock.json`)), lock(readFileSync('package-lock.json', 'utf8')))
      : [];
    let compared = { changed:[], removed:[] }, affected = { routes:new Set(), metadata:[], unattributed:[] };
    if (baseBuilt) {
      const headOutputs = await outputs(head);
      compared = compareOutputs(await outputs(baseDir), headOutputs);
      affected = affectedRoutes({ pages:manifest.pages, ...compared, edges:references(headOutputs) });
    }
    everything = runEverything({ pullRequest:Boolean(baseRef), baseBuilt, changedSources, harnessPackages, unattributed:affected.unattributed });
    routes = affected.routes;
    outputChanged = compared.changed.length + compared.removed.length > 0;
    const read = file => { try { return readFileSync(file, 'utf8'); } catch { return undefined; } };
    for (const file of new Set(tests.flatMap(t => [t.specFile, t.file]))) if (specTouched(repoPath(file), changedSources, read)) touchedFiles.add(file);
    summary.push(`Changed sources: ${changedSources.length}. Changed outputs: ${compared.changed.length} changed, ${compared.removed.length} removed.`);
    if (touchedFiles.size) summary.push(`Changed specs (run in full): ${[...touchedFiles].sort().join(', ')}`);
    if (routes.size) summary.push(`Pages whose output changed (${routes.size}): ${[...routes].sort().slice(0, 40).join(', ')}${routes.size > 40 ? ', …' : ''}`);
    if (affected.metadata.length) summary.push(`Changed metadata outputs: ${affected.metadata.join(', ')}`);
  }
  const kept = selectTests(tests, { everything:Boolean(everything), touchedFiles, outputChanged, routes });
  const shards = shardCount(kept.length);
  const reasons = Object.entries(Object.groupBy(kept, k => k.reason)).map(([reason, list]) => `${list.length} because ${reason}`);
  summary.unshift(everything ? `Running all ${tests.length} browser tests: ${everything}.` : `Running ${kept.length} of ${tests.length} browser tests${reasons.length ? ` (${reasons.join('; ')})` : ''} in ${shards} shard(s).`);

  await writeFile(out, kept.map(({ test }) => testKey(test) + '\n').join(''));
  console.log(summary.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Browser test selection\n\n${summary.map(line => `- ${line}`).join('\n')}\n`);
  if (process.env.GITHUB_OUTPUT) {
    const matrix = Array.from({ length:shards }, (_, i) => `${i + 1}/${shards}`);
    await appendFile(process.env.GITHUB_OUTPUT, `count=${kept.length}\nshards=${JSON.stringify(matrix)}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
