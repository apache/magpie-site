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

test("a spec's links resolve from tools/spec-loop/specs, where it lives upstream", () => {
  // Published at /docs/specs/, but its relative links are written for its real home.
  assert.equal(rewriteTarget("overview.md#scope", "specs", opts), "/docs/specs/overview#scope");
  assert.equal(rewriteTarget("../../../docs/modes.md", "specs", opts), "/docs/modes");
  assert.equal(
    rewriteTarget("../IMPLEMENTATION_PLAN.md", "specs", opts),
    "https://github.com/apache/magpie/blob/main/tools/spec-loop/IMPLEMENTATION_PLAN.md",
  );
});

test("a link from docs/ to a spec becomes its /docs/specs page", () => {
  assert.equal(
    rewriteTarget("../../tools/spec-loop/specs/release-management-skills.md#release-promote", "release-management", opts),
    "/docs/specs/release-management-skills#release-promote",
  );
  assert.equal(rewriteTarget("../tools/spec-loop/specs/README.md", "", opts), "/docs/specs/readme");
  // The directory itself is not a page.
  assert.equal(
    rewriteTarget("../tools/spec-loop/specs/", "", opts),
    "https://github.com/apache/magpie/tree/main/tools/spec-loop/specs/",
  );
});
