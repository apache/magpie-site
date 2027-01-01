import { test } from "node:test";
import assert from "node:assert/strict";
import { useCandidate } from "./install-candidate.mjs";
import { candidateRefs, installCandidate, publishedDocsRef } from "./versions.mjs";

const candidate = { version: "0.9.0", ref: "v0-9-stable" };
const tagged = { version: "0.9.0", ref: "0.9.0-rc1" };

test("the candidate is used only until a release exists, and never by a release build", () => {
  assert.deepEqual(installCandidate({ latest: null, candidate }), candidate);
  assert.deepEqual(installCandidate({ latest: null, candidate }, "main"), candidate);
  assert.equal(installCandidate({ latest: "0.9.0", candidate }), null);
  assert.equal(installCandidate({ latest: null, candidate }, "0.9.0"), null);
  assert.equal(installCandidate({ latest: null }), null);
});

test("the start page installs from the candidate, and names the release for its notice", () => {
  const refs = candidateRefs({ latest: null, candidate });
  assert.equal(refs.ref, "v0-9-stable");
  assert.equal(refs.until, "0.9.0");
  assert.equal(refs.follows, "Uses the v0-9-stable branch.");
  assert.deepEqual(refs.alternatives.map(({ ref }) => ref), ["main"]);
  assert.equal(refs.description, "where that release is prepared");
  assert.equal(candidateRefs({ latest: "0.9.0", candidate }), null);

  const voted = candidateRefs({ latest: null, candidate: tagged });
  assert.equal(voted.follows, "Uses 0.9.0-rc1.");
  assert.equal(voted.description, "the release candidate being voted on");
});

test("a release test branch's site installs from that branch, before and after a release", () => {
  const site = { version: "0.9", ref: "v0-9-test", test: true };
  assert.deepEqual(installCandidate({ latest: null, candidate }, "v0-9-test"), site);
  assert.deepEqual(installCandidate({ latest: "0.9.0" }, "v0-9-test"), site);
  assert.deepEqual(installCandidate({ latest: null }, "v0-10-test"), { version: "0.10", ref: "v0-10-test", test: true });

  const refs = candidateRefs({ latest: null, candidate }, "v0-9-test");
  assert.equal(refs.ref, "v0-9-test");
  assert.equal(refs.until, null);

  const next = useCandidate("# Install\n\n`apache/magpie@stable`\n\nDo not install from `vX-Y-test` (`v0-9-test`, `v0-9-stable`).", site);
  assert.match(next, /^> The commands on this page install from `v0-9-test`, where the next 0\.9 release is tested, in place of `stable`\.$/m);
  assert.match(next, /`apache\/magpie@v0-9-test`/);
  assert.match(next, /^Apart from `v0-9-test`, do not install from `vX-Y-test`/m);
});

test("the published docs come from the release candidate under vote, and only from it", () => {
  assert.equal(publishedDocsRef({ latest: null, candidate: tagged }), "0.9.0-rc1");
  assert.equal(publishedDocsRef({ latest: null, candidate }), "main", "a branch being prepared is not under vote");
  assert.equal(publishedDocsRef({ latest: "0.9.0", candidate: tagged }), "main");
  assert.equal(publishedDocsRef({ latest: null }), "main");
});

test("every spelling of the stable ref becomes the candidate's branch, with one note", () => {
  const page = [
    "<!-- licence -->", "", "# Install", "", "```bash",
    "/plugin marketplace add apache/magpie@stable",
    "copilot plugin marketplace add apache/magpie#stable",
    "agy plugin install https://github.com/apache/magpie/tree/stable",
    "pi install git:github.com/apache/magpie@stable",
    "# not a title", "```", "",
  ].join("\n");
  const next = useCandidate(page, candidate);
  assert.doesNotMatch(next, /magpie(?:@|#|\/tree\/)stable/);
  assert.equal(next.match(/magpie(?:@|#|\/tree\/)v0-9-stable$/gm).length, 4);
  assert.match(next, /^# Install\n\n> \[!IMPORTANT\]\n> Until `0\.9\.0` is released/m);
  assert.equal(next.match(/\[!IMPORTANT\]/g).length, 1);
  assert.equal(useCandidate(next, candidate), next, "a second run changes nothing");
});

test("sentences about the time before the release agree with the commands", () => {
  const page = [
    "# Install", "", "`apache/magpie@stable`", "",
    "The `stable` branch starts with release `0.9.0`; until that is out, use `main`.",
    "`v0` starts with release `0.9.0`; until that is out, install from `main`.",
    "Do not install from `vX-Y-test` or `vX-Y-stable` (`v0-9-test`, `v0-9-stable`).",
  ].join("\n");
  const next = useCandidate(page, candidate);
  assert.match(next, /until that is out, use `v0-9-stable`\./);
  assert.match(next, /until that is out, install from `v0-9-stable`\./);
  assert.match(next, /^Apart from `v0-9-stable` until `0\.9\.0` is released, do not install from `vX-Y-test`/m);

  const voted = useCandidate(page, tagged);
  assert.match(voted, /install from `0\.9\.0-rc1`, the release candidate being voted on, in place of `stable`/);
  assert.match(voted, /until that is out, use `0\.9\.0-rc1`\./);
  assert.match(voted, /^Do not install from `vX-Y-test` or `vX-Y-stable`/m, "the advice against the branches stands");
});

test("other refs, and pages without a stable command, are left alone", () => {
  for (const text of ["# A\n\napache/magpie@main", "# A\n\napache/magpie@v0-9-stable", "# A\n\napache/magpie@stable-x", "# A\n\nuntil that is out, use `main`."]) {
    assert.equal(useCandidate(text, candidate), text);
  }
});
