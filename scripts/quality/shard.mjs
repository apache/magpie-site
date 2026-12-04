// Playwright's --shard cuts the test list into contiguous ranges by count.
// Most of the suite's time is in one block of route tests, so contiguous
// ranges leave one shard with seconds of work and its neighbours with
// minutes. Dealing the listed tests out round-robin spreads every block
// evenly across the shards instead.

// "2/12" -> { current: 2, total: 12 }
export function parseShard(value) {
  const match = /^(\d+)\/(\d+)$/.exec(value ?? '');
  const current = Number(match?.[1]), total = Number(match?.[2]);
  if (!match || total < 1 || current < 1 || current > total) throw new Error(`Malformed shard "${value}": expected current/total, e.g. 2/12`);
  return { current, total };
}

// Flatten `playwright test --list --reporter=json` into tests in listing
// order. `file` is where the test is defined; `specFile`, the file-level
// suite, is the spec Playwright loads, which differs for tests a spec
// imports from a helper module (mobile.spec.mjs runs mobile.mjs's tests).
// The file suite's title is its file name, so only describe titles below it
// join the test's own title. `routes` are the pages a test declares it checks
// with `route` annotations (see select-tests.mjs).
export function listedTests(report) {
  const tests = [];
  const walk = (suite, specFile, titles) => {
    for (const spec of suite.specs ?? []) for (const test of spec.tests) {
      const routes = (test.annotations ?? []).filter(a => a.type === 'route').map(a => a.description);
      tests.push({ specFile, file: spec.file, titlePath: [...titles, spec.title], routes });
    }
    for (const child of suite.suites ?? []) walk(child, specFile, [...titles, child.title]);
  };
  for (const fileSuite of report.suites ?? []) walk(fileSuite, fileSuite.file, []);
  return tests;
}

// Every listed test lands in exactly one shard; shard i takes tests i-1,
// i-1+total, i-1+2*total, ... of the listing.
export function assignShard(tests, { current, total }) {
  return tests.filter((_, index) => index % total === current - 1);
}

// One test's identity: "file › title › ...", the --test-list line format.
// A title containing the delimiter would split into two, so refuse it.
export function testKey({ file, titlePath }) {
  for (const part of [file, ...titlePath]) if (part.includes('›') || part.includes('\n')) throw new Error(`Test title cannot go in a --test-list: ${JSON.stringify(part)}`);
  return [file, ...titlePath].join(' › ');
}

// --test-list decides which spec files to load by a line's file, then
// matches tests by the file they are defined in. A test from a helper module
// needs both: a line naming its spec, so the spec loads, and a line naming
// the helper, so the test matches.
export function testListFile(tests) {
  const lines = new Set();
  for (const test of tests) {
    if (test.specFile && test.specFile !== test.file) lines.add(testKey({ ...test, file: test.specFile }));
    lines.add(testKey(test));
  }
  return [...lines].join('\n') + '\n';
}
