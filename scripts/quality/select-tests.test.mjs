import test from 'node:test';
import assert from 'node:assert/strict';
import { affectedRoutes, compareOutputs, harnessPackagesChanged, importClosure, normalizeOutput, references, runEverything, selectTests, shardCount, specTouched } from './select-tests.mjs';

const site = entries => new Map(Object.entries(entries).map(([file, text]) => [file, Buffer.from(text)]));
const page = (css, body = '') => `<html><head><link rel="stylesheet" href="/_astro/${css}"></head><body>${body}</body></html>`;

// Two pages share the layout's stylesheet; the home page also has an island
// whose chunk imports a shared one by relative name, and a logo from public/.
const base = site({
  'index.html':page('layout.A1.css', '<astro-island uid="Z1abc" component-url="/_astro/Hero.H1.js"></astro-island><img src="/vendor-logos/a.svg">'),
  'docs/a/index.html':page('layout.A1.css', '<p>a</p>'),
  '_astro/layout.A1.css':'body{color:red}',
  '_astro/Hero.H1.js':'import{x}from"./client.C1.js";x()',
  '_astro/client.C1.js':'export const x=()=>1',
  'vendor-logos/a.svg':'<svg/>',
  'sitemap-0.xml':'<urlset/>',
  '.htaccess':'ErrorDocument 404 /404.html',
  'quality-routes.json':'{"token":"one"}',
});
const pages = [{ file:'index.html', route:'/' }, { file:'docs/a/index.html', route:'/docs/a/' }];
const routesFor = head => {
  const { changed, removed } = compareOutputs(base, head);
  return affectedRoutes({ pages, changed, removed, edges:references(head) });
};
const edit = changes => new Map([...base, ...site(changes)]);

test('island uids, which depend on the checkout path, are not a change', () => {
  const head = edit({ 'index.html':base.get('index.html').toString().replace('Z1abc', 'Q9xyz') });
  assert.deepEqual(compareOutputs(base, head), { changed:[], removed:[] });
  assert.equal(normalizeOutput('a.js', Buffer.from('uid="1"')).toString(), 'uid="1"');
});

test('the audit manifest, rewritten with a fresh token by every build, is not a change', () => {
  assert.deepEqual(compareOutputs(base, edit({ 'quality-routes.json':'{"token":"two"}' })).changed, []);
});

test('a page whose own HTML changed is affected, and only that page', () => {
  const result = routesFor(edit({ 'docs/a/index.html':page('layout.A1.css', '<p>b</p>') }));
  assert.deepEqual([...result.routes], ['/docs/a/']);
  assert.deepEqual(result.unattributed, []);
});

test('a chunk reached only through another chunk affects the page with the island', () => {
  const result = routesFor(edit({ '_astro/client.C1.js':'export const x=()=>2' }));
  assert.deepEqual([...result.routes], ['/']);
  assert.deepEqual(result.unattributed, []);
});

test('a public file with a stable name affects the pages that reference it', () => {
  assert.deepEqual([...routesFor(edit({ 'vendor-logos/a.svg':'<svg id="b"/>' })).routes], ['/']);
});

test('a shared stylesheet affects every page that links it', () => {
  assert.deepEqual([...routesFor(edit({ '_astro/layout.A1.css':'body{color:blue}' })).routes].sort(), ['/', '/docs/a/']);
});

test('a changed output no page references is unattributed, so everything runs', () => {
  const result = routesFor(edit({ '.htaccess':'ErrorDocument 404 /missing.html' }));
  assert.deepEqual(result.unattributed, ['.htaccess']);
  assert.match(runEverything({ pullRequest:true, baseBuilt:true, changedSources:[], harnessPackages:[], unattributed:result.unattributed }), /no page references/);
});

test('a removed output with a stable name counts as unattributed', () => {
  const head = new Map(base); head.delete('vendor-logos/a.svg');
  assert.deepEqual(routesFor(head).unattributed, ['vendor-logos/a.svg']);
});

test('a hashed asset renamed by a change is attributed through its new name', () => {
  const head = edit({ 'index.html':base.get('index.html').toString().replace('Hero.H1.js', 'Hero.H2.js'), '_astro/Hero.H2.js':'import{x}from"./client.C1.js";x(2)' });
  head.delete('_astro/Hero.H1.js');
  const result = routesFor(head);
  assert.deepEqual([...result.routes], ['/']);
  assert.deepEqual(result.unattributed, []);
});

test('sitemap and llms.txt changes are metadata: no route, but not unattributed', () => {
  const result = routesFor(edit({ 'sitemap-0.xml':'<urlset><url/></urlset>', 'llms.txt':'# new' }));
  assert.deepEqual([...result.routes], []);
  assert.deepEqual(result.metadata, ['llms.txt', 'sitemap-0.xml']);
  assert.deepEqual(result.unattributed, []);
});

test('everything runs outside a pull request, without a base build, or when the harness changed', () => {
  const ok = { pullRequest:true, baseBuilt:true, changedSources:['src/pages/index.astro'], harnessPackages:[], unattributed:[] };
  assert.equal(runEverything(ok), null);
  assert.match(runEverything({ ...ok, pullRequest:false }), /not a pull request/);
  assert.match(runEverything({ ...ok, baseBuilt:false }), /did not build/);
  assert.match(runEverything({ ...ok, changedSources:['playwright.config.mjs'] }), /harness changed: playwright.config.mjs/);
  assert.match(runEverything({ ...ok, changedSources:['.github/actions/playwright-chromium/action.yml'] }), /harness changed/);
  assert.match(runEverything({ ...ok, harnessPackages:['axe-core'] }), /packages changed: axe-core/);
});

test('only the browser and test packages count as harness packages', () => {
  const lock = versions => ({ packages:Object.fromEntries(Object.entries(versions).map(([name, version]) => [`node_modules/${name}`, { version }])) });
  assert.deepEqual(harnessPackagesChanged(lock({ knip:'1', 'playwright-core':'1.65.0' }), lock({ knip:'2', 'playwright-core':'1.65.0' })), []);
  assert.deepEqual(harnessPackagesChanged(lock({ 'playwright-core':'1.65.0' }), lock({ 'playwright-core':'1.66.0' })), ['playwright-core']);
});

const sources = {
  'tests/browser/site.spec.mjs':'import { test } from \'./fixtures.mjs\';\nimport { measureLayout } from "./layout.mjs";',
  'tests/browser/checkers.spec.mjs':'import { measureLayout } from \'./layout.mjs\';\nreadFileSync(\'src/styles/spacing.css\',\'utf8\')',
  'tests/browser/mobile.spec.mjs':'import { mobileExperienceTests } from \'./mobile.mjs\';',
  'tests/browser/mobile.mjs':'import { test } from \'./fixtures.mjs\';',
  'tests/browser/fixtures.mjs':'import { test } from \'@playwright/test\';',
  'tests/browser/layout.mjs':'export const measureLayout = () => [];',
};
const read = file => sources[file];

test('a spec depends on the relative modules it imports, transitively, but not on packages', () => {
  assert.deepEqual([...importClosure('tests/browser/mobile.spec.mjs', read)].sort(), ['tests/browser/fixtures.mjs', 'tests/browser/mobile.mjs', 'tests/browser/mobile.spec.mjs']);
});

test('a spec is touched by a change to itself, to a module it imports, or to a file it names', () => {
  assert.ok(specTouched('tests/browser/mobile.spec.mjs', ['tests/browser/fixtures.mjs'], read));
  assert.ok(specTouched('tests/browser/checkers.spec.mjs', ['src/styles/spacing.css'], read));
  assert.ok(!specTouched('tests/browser/site.spec.mjs', ['src/styles/spacing.css'], read));
  assert.ok(!specTouched('tests/browser/mobile.spec.mjs', ['tests/browser/layout.mjs'], read));
  // A path that only starts the same way as a named file is not that file.
  assert.ok(!specTouched('tests/browser/checkers.spec.mjs', ['src/styles/spacing.cs'], read));
});

const listed = [
  { specFile:'site.spec.mjs', file:'site.spec.mjs', titlePath:['responsive and accessible /'], routes:['/'] },
  { specFile:'site.spec.mjs', file:'site.spec.mjs', titlePath:['responsive and accessible /docs/a/'], routes:['/docs/a/'] },
  { specFile:'docs-tables.spec.mjs', file:'docs-tables.spec.mjs', titlePath:['tables (pages 1–2)'], routes:['/docs/a/', '/docs/b/'] },
  { specFile:'mobile.spec.mjs', file:'mobile.mjs', titlePath:['mobile reading flow'], routes:[] },
];
const titles = kept => kept.map(({ test }) => test.titlePath[0]);
const none = { everything:false, touchedFiles:new Set(), outputChanged:false, routes:new Set() };

test('no changed output and no changed spec selects nothing', () => {
  assert.deepEqual(selectTests(listed, none), []);
});

test('a changed page selects the tests declaring it and every untagged test', () => {
  const kept = selectTests(listed, { ...none, outputChanged:true, routes:new Set(['/docs/a/']) });
  assert.deepEqual(titles(kept), ['responsive and accessible /docs/a/', 'tables (pages 1–2)', 'mobile reading flow']);
  assert.deepEqual(kept.map(k => k.reason), ['its page changed', 'its page changed', 'the site changed']);
});

test('a changed spec selects all its tests, by its spec or by the helper defining them', () => {
  assert.deepEqual(titles(selectTests(listed, { ...none, touchedFiles:new Set(['site.spec.mjs']) })), ['responsive and accessible /', 'responsive and accessible /docs/a/']);
  assert.deepEqual(titles(selectTests(listed, { ...none, touchedFiles:new Set(['mobile.mjs']) })), ['mobile reading flow']);
});

test('everything selects every test', () => {
  assert.equal(selectTests(listed, { ...none, everything:true }).length, listed.length);
});

test('shards: none for no tests, one for a few, at most four', () => {
  assert.deepEqual([0, 1, 100, 101, 250, 370, 1000].map(n => shardCount(n)), [0, 1, 1, 2, 3, 4, 4]);
});
