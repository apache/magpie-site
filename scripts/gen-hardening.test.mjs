import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHECKS_DIR, groupMeasures, readMeasures } from "./gen-hardening.mjs";

function checkout(pages) {
  const root = mkdtempSync(join(tmpdir(), "magpie-hardening-"));
  mkdirSync(join(root, CHECKS_DIR), { recursive: true });
  for (const [name, text] of Object.entries(pages)) writeFileSync(join(root, CHECKS_DIR, name), text);
  return root;
}

test("measures are grouped by area and category, numbered in order, linking to their check pages", () => {
  const root = checkout({
    "H-BR-10.md": "<!-- licence -->\n\n# H-BR-10 · Review elevated access\n",
    "H-BR-02.md": "# H-BR-02 · Match publishing branches to the default branch\n",
    "H-CL-01.md": "# H-CL-01 · Remove static CI credentials\n",
    "README.md": "# Not a measure\n",
  });
  const { areas } = groupMeasures(readMeasures(root));
  assert.deepEqual(areas.map(a => a.label), ["Code and review", "Secrets and cloud"]);
  assert.deepEqual(areas[0].categories[0].measures.map(m => m.id), ["H-BR-02", "H-BR-10"]);
  assert.equal(areas[0].categories[0].measures[1].title, "Review elevated access");
  assert.equal(areas[1].categories.length, 1, "empty categories are left out");
  assert.equal(areas[1].categories[0].measures[0].href, `https://github.com/apache/magpie/blob/main/${CHECKS_DIR}/H-CL-01.md`);
});

test("a category without an area fails instead of disappearing from the page", () => {
  const root = checkout({ "H-ZZ-01.md": "# H-ZZ-01 · Something new\n" });
  assert.throws(() => groupMeasures(readMeasures(root)), /categories without an area: ZZ/);
});

test("a check page whose heading does not name its own ID fails", () => {
  assert.throws(() => readMeasures(checkout({ "H-BR-01.md": "# H-BR-02 · Wrong page\n" })), /expected a first heading/);
  assert.throws(() => readMeasures(checkout({ "H-BR-01.md": "# Require approval\n" })), /expected a first heading/);
});

test("a checkout without measures fails", () => {
  assert.throws(() => groupMeasures(readMeasures(checkout({}))), /no hardening measures/);
});
