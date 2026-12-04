#!/usr/bin/env node
// Render the per-skill token table on the mode-economics page.
//
// apache/magpie keeps no token counts in the repository. It once committed
// this table to docs/mode-economics.md, then stamped each skill's count into
// its frontmatter; both made independent pull requests conflict on generated
// lines (apache/magpie#1394, #2638). The page now carries a marker that the
// website build replaces with the output of `skill-token-count --table`.
//
// This runs that tool from the synced framework checkout, so the counts, the
// method and the table are upstream's own: nothing here re-implements the
// tokenizer. It needs uv, which provisions the tool's pinned Python and
// tiktoken, and network access once to download and verify the vocabulary.
// Where that is not possible (an offline or sandboxed checkout) the page says
// so instead of showing a table; with MAGPIE_REQUIRE_TOKEN_TABLE=1, as the
// published build sets it, it fails instead.
//
// Usage: node gen-skill-tokens.mjs <framework-root> <mode-economics.md>
//
// Invoked by scripts/sync-docs.sh after the docs are copied and before the
// link rewrite, so the table's `../skills/<name>/SKILL.md` links are rewritten
// exactly like any other link into the framework tree.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The marker apache/magpie's docs/mode-economics.md carries in place of the table.
export const MARKER_RE = /<!--\s*SKILL TOKEN TABLE\b[\s\S]*?-->/;

// What the page shows when this build could not run the tool.
export const UNAVAILABLE =
  "> The per-skill table is calculated when the site is published. In an apache/magpie\n" +
  "> checkout, print it with\n" +
  "> `uv run --project tools/skill-token-count skill-token-count --table`.";

// Replace the marker with the table. Returns the document unchanged when there
// is no marker (an older framework checkout that still commits its own table).
export function fillMarker(document, table) {
  return MARKER_RE.test(document) ? document.replace(MARKER_RE, () => table) : document;
}

// Run apache/magpie's skill-token-count from the checkout at `root`: prepare
// the verified vocabulary cache (a no-op once it is there), then print the
// table. Returns { table } or { error }. `run` is spawnSync, replaceable in
// tests.
export function tokenTable(root, run = spawnSync) {
  const tool = join(root, "tools", "skill-token-count");
  // --frozen: the framework's lockfile as committed; --no-dev: only the tool
  // and its pinned tiktoken, not the workspace's test and lint toolchain.
  const uv = (...args) =>
    run("uv", ["run", "--frozen", "--no-dev", "--project", tool, "skill-token-count", ...args], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
  for (const [step, args] of [["preparing the tokenizer", ["--prepare-tokenizer"]], ["calculating the table", ["--table", "--root", root]]]) {
    const result = uv(...args);
    if (result.error) return { error: `${step}: ${result.error.code === "ENOENT" ? "uv is not installed" : result.error.message}` };
    if (result.status !== 0) return { error: `${step}: exit ${result.status}: ${(result.stderr ?? "").trim()}` };
    if (args[0] === "--table") {
      const table = (result.stdout ?? "").trim();
      // A table with no rows would publish an empty section that looks valid.
      if (!/^\| Skill file \| Measured tokens \|$/m.test(table) || !/^\| \[/m.test(table)) {
        return { error: `${step}: unexpected output:\n${table.slice(0, 500)}` };
      }
      return { table };
    }
  }
}

function main() {
  const [, , root, docPath] = process.argv;
  if (!root || !docPath) {
    console.error("usage: gen-skill-tokens.mjs <framework-root> <mode-economics.md>");
    process.exit(1);
  }
  if (!existsSync(docPath)) {
    console.warn(`⚠ ${docPath} not found; skipping the skill token table`);
    return;
  }
  const document = readFileSync(docPath, "utf8");
  if (!MARKER_RE.test(document)) {
    console.warn("⚠ no SKILL TOKEN TABLE marker in mode-economics.md; leaving it as synced");
    return;
  }
  const { table, error } = tokenTable(root);
  if (error) {
    if (process.env.MAGPIE_REQUIRE_TOKEN_TABLE === "1") {
      console.error(`✗ skill token table: ${error}`);
      process.exit(1);
    }
    console.warn(`⚠ skill token table not rendered (${error}); the page says where to find it`);
    writeFileSync(docPath, fillMarker(document, UNAVAILABLE));
    return;
  }
  writeFileSync(docPath, fillMarker(document, table));
  console.log(`✓ Rendered ${table.split("\n").filter((line) => line.startsWith("| [")).length} skill token counts into ${docPath}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
