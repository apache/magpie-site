import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  latestPatchPerLine,
  normalizeBase,
  pinMarketplaceCommand,
  resolveSiteChannel,
  stableDownloadRelease,
  versionSelectorOptions,
} from "./versions.mjs";
import { finalizeSubpathDir, linkVersionSelectors } from "./build-versions.mjs";

test("normalizeBase enforces leading and trailing slashes", () => {
  assert.equal(normalizeBase(), "/");
  assert.equal(normalizeBase("/"), "/");
  assert.equal(normalizeBase("0.9.0"), "/0.9.0/");
  assert.equal(normalizeBase("/0.9.0"), "/0.9.0/");
  assert.equal(normalizeBase("/0.9.0/"), "/0.9.0/");
});

test("resolveSiteChannel distinguishes stable and dev channels", () => {
  const stable = resolveSiteChannel({});
  assert.equal(stable.channel, "stable");
  assert.equal(stable.isDev, false);
  assert.equal(stable.siteUrl, "https://magpie.apache.org");
  assert.equal(stable.base, "/");
  assert.equal(stable.docsRef, "main");

  const tagged = resolveSiteChannel({
    SITE_BASE: "/0.9.0/",
    MAGPIE_SITE_VERSION: "0.9.0",
    MAGPIE_DOCS_BRANCH: "0.9.0",
  });
  assert.equal(tagged.channel, "stable");
  assert.equal(tagged.base, "/0.9.0/");
  assert.equal(tagged.siteVersion, "0.9.0");
  assert.equal(tagged.docsRef, "0.9.0");

  const devByUrl = resolveSiteChannel({ SITE_URL: "https://dev.magpie.apache.org/" });
  assert.equal(devByUrl.channel, "dev");
  assert.equal(devByUrl.isDev, true);
  assert.equal(devByUrl.siteUrl, "https://dev.magpie.apache.org");
  assert.equal(devByUrl.stableSiteUrl, "https://magpie.apache.org");
  assert.equal(devByUrl.docsRef, "main");
});

test("latestPatchPerLine keeps the newest patch of each minor line", () => {
  const picked = latestPatchPerLine([
    { version: "0.9.0", date: "2026-12-23" },
    { version: "0.9.1", date: "2027-01-10" },
    { version: "1.0.0", date: "2027-03-01" },
    { version: "0.9.2", date: "2027-02-01" },
    { version: "1.0.1", date: "2027-04-01" },
  ]);
  assert.deepEqual(
    picked.map((entry) => entry.version),
    ["1.0.1", "0.9.2"],
  );
});

test("versionSelectorOptions hides selector for a single version and activates for multiple", () => {
  assert.deepEqual(
    versionSelectorOptions({
      versions: [{ version: "0.9.0" }],
      latest: "0.9.0",
      currentVersion: "0.9.0",
    }),
    [],
  );

  const multi = versionSelectorOptions({
    versions: [{ version: "1.0.0" }, { version: "0.9.1" }, { version: "0.9.0" }],
    latest: "1.0.0",
    currentVersion: "1.0.0",
  });
  assert.deepEqual(multi, [
    { version: "1.0.0", label: "1.0.0 (latest)", homeHref: "/", isLatest: true, isCurrent: true },
    { version: "0.9.1", label: "0.9.1", homeHref: "/0.9.1/", isLatest: false, isCurrent: false },
  ]);

  const olderPatch = versionSelectorOptions({
    versions: [{ version: "0.9.1" }, { version: "0.9.0" }],
    latest: "0.9.1",
    currentVersion: "0.9.0",
  });
  assert.deepEqual(olderPatch, [
    { version: "0.9.1", label: "0.9.1 (latest)", homeHref: "/", isLatest: true, isCurrent: false },
    { version: "0.9.0", label: "0.9.0", homeHref: "/0.9.0/", isLatest: false, isCurrent: true },
  ]);
});

test("stableDownloadRelease tracks latest version when released and falls back before 0.9.0", () => {
  assert.deepEqual(
    stableDownloadRelease({
      latest: null,
      downloads: { version: "0.1.0", date: "2026-07-19" },
      versions: [],
    }),
    { version: "0.1.0", date: "2026-07-19" },
  );
  assert.deepEqual(
    stableDownloadRelease({
      latest: "0.9.0",
      downloads: { version: "0.1.0", date: "2026-07-19" },
      versions: [{ version: "0.9.0", date: "2026-12-23" }],
    }),
    { version: "0.9.0", date: "2026-12-23" },
  );
});

test("pinMarketplaceCommand pins stable releases and tracks main on dev", () => {
  const raw = "/plugin marketplace add apache/magpie\n/plugin install magpie-setup@apache-magpie";
  assert.equal(
    pinMarketplaceCommand(raw, "0.9.0"),
    "/plugin marketplace add apache/magpie@0.9.0\n/plugin install magpie-setup@apache-magpie",
  );
  assert.equal(
    pinMarketplaceCommand("/plugin marketplace add apache/magpie@0.9.0\n/plugin install x", ""),
    "/plugin marketplace add apache/magpie\n/plugin install x",
  );
});

test("linkVersionSelectors links to matching pages across versions with home-page fallback", () => {
  const dir = mkdtempSync(join(tmpdir(), "magpie-versions-"));
  try {
    mkdirSync(join(dir, "docs/modes"), { recursive: true });
    mkdirSync(join(dir, "docs/new-in-1"), { recursive: true });
    mkdirSync(join(dir, "0.9.0/docs/modes"), { recursive: true });

    const nav = '<a href="/" data-version-target="1.0.0">1.0.0</a><a href="/0.9.0/" data-version-target="0.9.0">0.9.0</a>';
    writeFileSync(join(dir, "index.html"), nav);
    writeFileSync(join(dir, "docs/modes/index.html"), nav);
    writeFileSync(join(dir, "docs/new-in-1/index.html"), nav);
    writeFileSync(join(dir, "0.9.0/index.html"), nav);
    writeFileSync(join(dir, "0.9.0/docs/modes/index.html"), nav);

    linkVersionSelectors(dir, {
      latest: "1.0.0",
      versions: [{ version: "1.0.0" }, { version: "0.9.0" }],
    });

    assert.equal(
      readFileSync(join(dir, "docs/modes/index.html"), "utf8"),
      '<a href="/docs/modes/" data-version-target="1.0.0">1.0.0</a><a href="/0.9.0/docs/modes/" data-version-target="0.9.0">0.9.0</a>',
    );
    assert.equal(
      readFileSync(join(dir, "docs/new-in-1/index.html"), "utf8"),
      '<a href="/docs/new-in-1/" data-version-target="1.0.0">1.0.0</a><a href="/0.9.0/" data-version-target="0.9.0">0.9.0</a>',
    );
    assert.equal(
      readFileSync(join(dir, "0.9.0/docs/modes/index.html"), "utf8"),
      '<a href="/docs/modes/" data-version-target="1.0.0">1.0.0</a><a href="/0.9.0/docs/modes/" data-version-target="0.9.0">0.9.0</a>',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("finalizeSubpathDir scopes ErrorDocument 404 and static redirects to the subpath and removes robots.txt", () => {
  const dir = mkdtempSync(join(tmpdir(), "magpie-subpath-"));
  try {
    writeFileSync(join(dir, ".htaccess"), "ErrorDocument 404 /404.html\n");
    writeFileSync(join(dir, "robots.txt"), "User-agent: *\n");
    mkdirSync(join(dir, "skills"), { recursive: true });
    writeFileSync(
      join(dir, "skills/index.html"),
      '<!doctype html><meta http-equiv="refresh" content="0;url=/docs"><link rel="canonical" href="https://magpie.apache.org/docs"><a href="/docs">Redirect</a>',
    );
    finalizeSubpathDir(dir, "0.9.0");
    assert.equal(readFileSync(join(dir, ".htaccess"), "utf8"), "ErrorDocument 404 /0.9.0/404.html\n");
    assert.equal(
      readFileSync(join(dir, "skills/index.html"), "utf8"),
      '<!doctype html><meta http-equiv="refresh" content="0;url=/0.9.0/docs"><link rel="canonical" href="https://magpie.apache.org/0.9.0/docs"><a href="/0.9.0/docs">Redirect</a>',
    );
    assert.throws(() => readFileSync(join(dir, "robots.txt"), "utf8"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
