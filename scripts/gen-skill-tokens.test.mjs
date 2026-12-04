import { test } from "node:test";
import assert from "node:assert/strict";
import { fillMarker, MARKER_RE, tokenTable, UNAVAILABLE } from "./gen-skill-tokens.mjs";

// What `skill-token-count --table` prints (apache/magpie#2638).
const TABLE = [
  "Tokenizer: **tiktoken 0.14.0, `cl100k_base`**. Method: full UTF-8 file,",
  "",
  "| Skill file | Measured tokens |",
  "|---|---:|",
  "| [audit-finding-fix](../skills/audit-finding-fix/SKILL.md) | 6,148 |",
].join("\n");

// A stand-in for spawnSync that records its calls and answers each in turn.
const runner = (...answers) => {
  const calls = [];
  const run = (command, args, options) => {
    calls.push({ command, args, cwd: options.cwd });
    return answers.shift();
  };
  return { run, calls };
};

test("runs upstream's tool from the framework checkout: prepare, then print the table", () => {
  const { run, calls } = runner({ status: 0, stdout: "Verified tokenizer cache: x\n" }, { status: 0, stdout: TABLE + "\n" });
  assert.deepEqual(tokenTable("/fw", run), { table: TABLE });
  const tool = ["run", "--frozen", "--no-dev", "--project", "/fw/tools/skill-token-count", "skill-token-count"];
  assert.deepEqual(calls, [
    { command: "uv", args: [...tool, "--prepare-tokenizer"], cwd: "/fw" },
    { command: "uv", args: [...tool, "--table", "--root", "/fw"], cwd: "/fw" },
  ]);
});

test("a missing uv is reported as such", () => {
  const { run } = runner({ error: Object.assign(new Error("spawn uv ENOENT"), { code: "ENOENT" }) });
  assert.deepEqual(tokenTable("/fw", run), { error: "preparing the tokenizer: uv is not installed" });
});

test("a failed step reports its exit status and stderr, and stops", () => {
  const { run, calls } = runner({ status: 2, stderr: "skill-token-count: Tokenizer cache missing or corrupt.\n" });
  assert.deepEqual(tokenTable("/fw", run), { error: "preparing the tokenizer: exit 2: skill-token-count: Tokenizer cache missing or corrupt." });
  assert.equal(calls.length, 1);
});

test("a table without rows is an error, not an empty section", () => {
  const empty = TABLE.split("\n").slice(0, -1).join("\n");
  const { run } = runner({ status: 0, stdout: "" }, { status: 0, stdout: empty });
  assert.match(tokenTable("/fw", run).error, /^calculating the table: unexpected output/);
});

test("matches the marker apache/magpie ships", () => {
  const marker =
    "<!-- SKILL TOKEN TABLE — the website build replaces this marker with the output of `skill-token-count --table`. -->";
  assert.ok(MARKER_RE.test(`before\n${marker}\nafter`));
});

test("fills the marker and leaves the rest of the page alone", () => {
  const doc = "before\n<!-- SKILL TOKEN TABLE x -->\nafter\n";
  assert.equal(fillMarker(doc, "TABLE"), "before\nTABLE\nafter\n");
});

test("leaves a page without the marker untouched", () => {
  assert.equal(fillMarker("an older page with its own table", "TABLE"), "an older page with its own table");
});

test("a table containing $-patterns is inserted literally", () => {
  assert.equal(fillMarker("<!-- SKILL TOKEN TABLE -->", "$& $1"), "$& $1");
});

test("without the tool, the page points to where the table is calculated", () => {
  assert.match(UNAVAILABLE, /skill-token-count --table/);
  assert.doesNotMatch(UNAVAILABLE, /SKILL TOKEN TABLE/);
});
