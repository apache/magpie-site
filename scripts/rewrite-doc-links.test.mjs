import { test } from "node:test";
import assert from "node:assert/strict";
import { rewriteTarget } from "./rewrite-doc-links.mjs";

const opts = { root: "/nonexistent", base: "" };

test("a doc link becomes its lowercased, extensionless site route", () => {
  assert.equal(rewriteTarget("setup/README.md#install", "", opts), "/docs/setup/readme#install");
  assert.equal(rewriteTarget("../modes.md", "security", opts), "/docs/modes");
});

test("links to the framework overview, docs/index.md, go to /docs/about", () => {
  assert.equal(rewriteTarget("index.md", "", opts), "/docs/about");
  assert.equal(rewriteTarget("../index.md#key-concepts", "quick-start", opts), "/docs/about#key-concepts");
  assert.equal(rewriteTarget("index.md", "", { ...opts, base: "/site" }), "/site/docs/about");
});

test("links outside docs/ go to GitHub; absolute, external and fragment links are left alone", () => {
  assert.equal(rewriteTarget("../MISSION.md", "", opts), "https://github.com/apache/magpie/blob/main/MISSION.md");
  assert.equal(rewriteTarget("https://example.org/a.md", "", opts), null);
  assert.equal(rewriteTarget("/docs/modes", "", opts), null);
  assert.equal(rewriteTarget("#anchor", "", opts), null);
});
