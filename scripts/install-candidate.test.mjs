import { test } from "node:test";
import assert from "node:assert/strict";
import { useCandidate } from "./install-candidate.mjs";
import { candidateRefs, installCandidate } from "./versions.mjs";

const candidate = { version: "0.9.0", ref: "v0-9-stable" };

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
  assert.equal(refs.version, "0.9.0");
  assert.equal(refs.follows, "Uses the v0-9-stable branch.");
  assert.deepEqual(refs.alternatives.map(({ ref }) => ref), ["main"]);
  assert.equal(candidateRefs({ latest: "0.9.0", candidate }), null);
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
});

test("other refs, and pages without a stable command, are left alone", () => {
  for (const text of ["# A\n\napache/magpie@main", "# A\n\napache/magpie@v0-9-stable", "# A\n\napache/magpie@stable-x", "# A\n\nuntil that is out, use `main`."]) {
    assert.equal(useCandidate(text, candidate), text);
  }
});
