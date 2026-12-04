import test from 'node:test';
import assert from 'node:assert/strict';
import { assignShard, listedTests, parseShard, testKey, testListFile } from './shard.mjs';

// The shape `playwright test --list --reporter=json` reports: a file suite
// titled with the file name, specs on it and on nested describe suites.
const report = { suites: [
  { title:'checkers.spec.mjs', file:'checkers.spec.mjs', specs:[
    { title:'light one', file:'checkers.spec.mjs', tests:[{}] },
    { title:'light two', file:'checkers.spec.mjs', tests:[{}] },
  ] },
  { title:'site.spec.mjs', file:'site.spec.mjs', specs:[
    ...Array.from({ length:9 }, (_, i) => ({ title:`responsive and accessible /docs/${i}/`, file:'site.spec.mjs', tests:[{ annotations:[{ type:'route', description:`/docs/${i}/` }, { type:'slow' }] }] })),
  ], suites:[
    { title:'home', file:'site.spec.mjs', specs:[{ title:'hero advances', file:'site.spec.mjs', tests:[{}] }] },
  ] },
  // mobile.spec.mjs imports its tests from mobile.mjs: the spec reports the
  // helper as each test's file.
  { title:'mobile.spec.mjs', file:'mobile.spec.mjs', specs:[
    { title:'mobile reading flow stays usable at 320', file:'mobile.mjs', tests:[{}] },
  ] },
] };

test('listed tests keep listing order and their describe titles, not the file suite title', () => {
  const tests = listedTests(report);
  assert.equal(tests.length, 13);
  assert.deepEqual(tests[0], { specFile:'checkers.spec.mjs', file:'checkers.spec.mjs', titlePath:['light one'], routes:[] });
  assert.deepEqual(tests[11], { specFile:'site.spec.mjs', file:'site.spec.mjs', titlePath:['home', 'hero advances'], routes:[] });
  assert.deepEqual(tests[12], { specFile:'mobile.spec.mjs', file:'mobile.mjs', titlePath:['mobile reading flow stays usable at 320'], routes:[] });
});

test('a test carries the routes its route annotations declare, and no other annotation', () => {
  assert.deepEqual(listedTests(report)[2].routes, ['/docs/0/']);
});

test('every listed test lands in exactly one shard, whatever the shard count', () => {
  const tests = listedTests(report);
  for (const total of [1, 2, 5, 12, 13, 20]) {
    const seen = new Map();
    for (let current = 1; current <= total; current++) for (const t of assignShard(tests, { current, total })) {
      seen.set(testKey(t), (seen.get(testKey(t)) ?? 0) + 1);
    }
    assert.equal(seen.size, tests.length, `${total} shards cover every test`);
    assert.ok([...seen.values()].every(count => count === 1), `${total} shards run each test once`);
  }
});

test('round-robin spreads a contiguous block of heavy tests evenly', () => {
  // Playwright's contiguous --shard=1/3 would give shard 1 both light tests
  // and only two of the nine route tests; round-robin gives each shard three.
  const tests = listedTests(report);
  for (let current = 1; current <= 3; current++) {
    const routes = assignShard(tests, { current, total:3 }).filter(t => t.titlePath[0].startsWith('responsive'));
    assert.equal(routes.length, 3);
  }
});

test('shard values are validated', () => {
  assert.deepEqual(parseShard('2/12'), { current:2, total:12 });
  for (const bad of ['0/3', '4/3', '1/0', '1', 'a/b', '', undefined]) assert.throws(() => parseShard(bad), /Malformed shard/);
});

test('the test list uses the --test-list delimiter and refuses titles that contain it', () => {
  assert.equal(testListFile([{ specFile:'site.spec.mjs', file:'site.spec.mjs', titlePath:['home', 'hero advances'] }]), 'site.spec.mjs › home › hero advances\n');
  assert.throws(() => testListFile([{ file:'a.spec.mjs', titlePath:['x › y'] }]), /cannot go in a --test-list/);
});

test('a test from a helper module is listed under its spec too, so that spec loads', () => {
  // --test-list loads files by a line's file but matches tests by where they
  // are defined; without the spec line no helper-module test would run.
  const [helper] = listedTests(report).filter(t => t.file === 'mobile.mjs');
  assert.equal(testListFile([helper]), 'mobile.spec.mjs › mobile reading flow stays usable at 320\nmobile.mjs › mobile reading flow stays usable at 320\n');
});
