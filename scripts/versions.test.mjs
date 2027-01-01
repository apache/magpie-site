import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ensureDevRobotsHeader,
  installRefs,
  latestPatchPerLine,
  normalizeBase,
  pinInstallCommands,
  releaseBranchRefs,
  resolveSiteChannel,
  stableDownloadRelease,
  versionSelectorOptions,
  versionsPayload,
} from "./versions.mjs";
import { buildVersions, finalizeSubpathDir, linkVersionSelectors } from "./build-versions.mjs";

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

  const devByUrl = resolveSiteChannel({ SITE_URL: "https://magpie-dev.staged.apache.org/" });
  assert.equal(devByUrl.channel, "dev");
  assert.equal(devByUrl.isDev, true);
  assert.equal(devByUrl.siteUrl, "https://magpie-dev.staged.apache.org");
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

test("releaseBranchRefs and versionsPayload compute stable branches and catalog entries", () => {
  assert.equal(releaseBranchRefs(""), null);
  assert.equal(releaseBranchRefs("invalid"), null);
  assert.deepEqual(releaseBranchRefs("0.9.0"), {
    stable: "stable",
    major: "v0",
    minor: "v0-9",
    tag: "0.9.0",
  });
  assert.deepEqual(releaseBranchRefs("1.2.3"), {
    stable: "stable",
    major: "v1",
    minor: "v1-2",
    tag: "1.2.3",
  });

  assert.deepEqual(versionsPayload({ latest: "0.9.0", versions: [{ version: "0.9.0" }] }), {
    latest: "0.9.0",
    versions: [{ version: "0.9.0", label: "0.9.0 (latest)", homeHref: "/", isLatest: true }],
  });
  assert.deepEqual(
    versionsPayload({
      latest: "0.9.1",
      versions: [{ version: "0.9.1" }, { version: "0.9.0" }],
    }),
    {
      latest: "0.9.1",
      versions: [{ version: "0.9.1", label: "0.9.1 (latest)", homeHref: "/", isLatest: true }],
    },
  );
  assert.deepEqual(
    versionsPayload({
      latest: "1.0.0",
      versions: [{ version: "1.0.0" }, { version: "0.9.1" }, { version: "0.9.0" }],
    }),
    {
      latest: "1.0.0",
      versions: [
        { version: "1.0.0", label: "1.0.0 (latest)", homeHref: "/", isLatest: true },
        { version: "0.9.1", label: "0.9.1", homeHref: "/0.9.1/", isLatest: false },
      ],
    },
  );
});

test("the root site installs from stable, a frozen version from its own release line", () => {
  assert.equal(installRefs("", "/"), null);
  const root = installRefs("0.9.0", "/");
  assert.equal(root.ref, "stable");
  assert.match(root.follows, /stable branch \(currently Apache Magpie 0\.9\.0\)/);
  assert.deepEqual(root.alternatives.map(({ ref }) => ref), ["v0", "v0-9", "0.9.0"]);

  const frozen = installRefs("0.9.0", "/0.9.0/");
  assert.equal(frozen.ref, "v0-9");
  assert.equal(frozen.follows, "Follows the v0-9 branch, the latest 0.9 release.");
  assert.deepEqual(frozen.alternatives.map(({ ref }) => ref), ["stable", "v0", "0.9.0"]);
  // The page is never rebuilt, so it must not say what a moving branch holds now.
  assert.doesNotMatch(frozen.follows, /currently/);
});

test("pinInstallCommands points ref-capable harnesses at stable/branches on stable and main on dev", () => {
  const claudeRaw = "/plugin marketplace add apache/magpie\n/plugin install magpie-setup@apache-magpie";
  assert.equal(
    pinInstallCommands("claude", claudeRaw, "stable"),
    "/plugin marketplace add apache/magpie@stable\n/plugin install magpie-setup@apache-magpie",
  );
  assert.equal(
    pinInstallCommands("claude", claudeRaw, "0.9.0"),
    "/plugin marketplace add apache/magpie@0.9.0\n/plugin install magpie-setup@apache-magpie",
  );
  assert.equal(
    pinInstallCommands("claude", "/plugin marketplace add apache/magpie@stable\n/plugin install x", ""),
    "/plugin marketplace add apache/magpie\n/plugin install x",
  );

  const codexRaw = "codex plugin marketplace add apache/magpie\ncodex plugin add magpie-setup@apache-magpie";
  assert.equal(
    pinInstallCommands("codex", codexRaw, "stable"),
    "codex plugin marketplace add apache/magpie@stable\ncodex plugin add magpie-setup@apache-magpie",
  );
  assert.equal(
    pinInstallCommands("codex", "codex plugin marketplace add apache/magpie --ref stable\ncodex plugin add x", ""),
    "codex plugin marketplace add apache/magpie\ncodex plugin add x",
  );

  // Upstream writes the ref as @<ref>; before that it wrote none.
  assert.equal(
    pinInstallCommands("codex", "codex plugin marketplace add apache/magpie@stable\ncodex plugin add x", ""),
    "codex plugin marketplace add apache/magpie\ncodex plugin add x",
  );
  assert.equal(
    pinInstallCommands("codex", "codex plugin marketplace add apache/magpie@stable", "0.9.0"),
    "codex plugin marketplace add apache/magpie@0.9.0",
  );

  assert.equal(
    pinInstallCommands("copilot", "https://github.com/apache/magpie", "stable"),
    "apache/magpie#stable",
  );
  assert.equal(
    pinInstallCommands("copilot", "apache/magpie#stable", ""),
    "https://github.com/apache/magpie",
  );

  const antigravityRaw = "agy plugin install https://github.com/apache/magpie";
  assert.equal(pinInstallCommands("antigravity", antigravityRaw, "stable"), `${antigravityRaw}/tree/stable`);
  assert.equal(pinInstallCommands("antigravity", antigravityRaw, ""), antigravityRaw);
  assert.equal(pinInstallCommands("antigravity", `${antigravityRaw}/tree/stable`, ""), antigravityRaw);
  assert.equal(pinInstallCommands("antigravity", `${antigravityRaw}/tree/stable`, "0.9.0"), `${antigravityRaw}/tree/0.9.0`);

  const cursorRaw = "https://github.com/apache/magpie";
  assert.equal(pinInstallCommands("cursor", cursorRaw, "stable"), cursorRaw);
  assert.equal(pinInstallCommands("cursor", cursorRaw, ""), cursorRaw);

  assert.throws(() => pinInstallCommands("claude", "unrecognized claude command", "stable"), /Failed to pin claude/);
  assert.throws(() => pinInstallCommands("codex", "codex install foo", "stable"), /Failed to pin codex/);
  assert.throws(() => pinInstallCommands("copilot", "https://example.com/other", "stable"), /Failed to pin copilot/);
  assert.throws(() => pinInstallCommands("antigravity", "agy install foo", "stable"), /Failed to pin antigravity/);
  // A ref left in place would send people to a branch that may not exist yet.
  assert.throws(() => pinInstallCommands("codex", "codex plugin marketplace add apache/magpie#stable", ""), /Failed to unpin codex/);
  assert.throws(() => pinInstallCommands("antigravity", `${antigravityRaw}@stable`, ""), /Failed to unpin antigravity/);

  const syncedInstallPath = new URL("../src/content/docs/setup/marketplace-install.md", import.meta.url);
  if (existsSync(syncedInstallPath)) {
    const body = readFileSync(syncedInstallPath, "utf8").replace(/\r\n/g, "\n");
    const cmdFor = (heading) => body.split(`## ${heading}\n`)[1]?.split("\n## ")[0]?.match(/```(?:bash|text)\n([\s\S]*?)```/)?.[1].trim();
    assert.match(pinInstallCommands("claude", cmdFor("Claude Code"), "stable"), /apache\/magpie@stable/);
    assert.match(pinInstallCommands("codex", cmdFor("OpenAI Codex CLI"), "stable"), /^codex plugin marketplace add apache\/magpie@stable$/m);
    assert.equal(pinInstallCommands("copilot", cmdFor("VS Code / GitHub Copilot"), "stable"), "apache/magpie#stable");
    assert.match(pinInstallCommands("antigravity", cmdFor("Google Antigravity"), "stable"), /^agy plugin install https:\/\/github\.com\/apache\/magpie\/tree\/stable$/m);
    for (const [id, heading] of [["claude", "Claude Code"], ["codex", "OpenAI Codex CLI"], ["antigravity", "Google Antigravity"], ["copilot", "VS Code / GitHub Copilot"]]) {
      assert.doesNotMatch(pinInstallCommands(id, cmdFor(heading), ""), /stable/, `${id} names no release ref on the development site`);
    }
  }
});

test("ensureDevRobotsHeader appends top-level noindex even when FilesMatch already sets it", () => {
  const realHtaccess = readFileSync(new URL("../public/.htaccess", import.meta.url), "utf8");
  assert.match(realHtaccess, /^\s+Header set X-Robots-Tag "noindex"$/m);
  assert.doesNotMatch(realHtaccess, /^Header set X-Robots-Tag "noindex"$/m);

  const updated = ensureDevRobotsHeader(realHtaccess);
  assert.match(updated, /^Header set X-Robots-Tag "noindex"$/m);
  assert.equal(ensureDevRobotsHeader(updated), updated);
});

test("build.yml passes git config before ls-remote rather than using --config", () => {
  const buildYml = readFileSync(new URL("../.github/workflows/build.yml", import.meta.url), "utf8");
  assert.doesNotMatch(buildYml, /git\s+ls-remote\b[^\n]*--config/);
  assert.match(buildYml, /git -c credential\.helper= ls-remote --exit-code --heads/);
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

test("finalizeSubpathDir scopes ErrorDocument 404 and static redirects and removes root-only files", () => {
  const dir = mkdtempSync(join(tmpdir(), "magpie-subpath-"));
  try {
    writeFileSync(join(dir, ".htaccess"), "ErrorDocument 404 /404.html\n");
    writeFileSync(join(dir, "robots.txt"), "User-agent: *\n");
    writeFileSync(join(dir, "versions.json"), "{}\n");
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
    assert.throws(() => readFileSync(join(dir, "versions.json"), "utf8"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("build-versions CLI executes main when invoked directly and buildVersions assembles root and subpaths", async () => {
  const dir = mkdtempSync(join(tmpdir(), "magpie-build-versions-"));
  try {
    const nullConfig = join(dir, "versions-null.json");
    writeFileSync(nullConfig, JSON.stringify({ latest: null, versions: [] }));
    const cli = spawnSync(
      process.execPath,
      ["scripts/build-versions.mjs", `--out=${join(dir, "cli-out")}`, `--config=${nullConfig}`],
      { encoding: "utf8" },
    );
    assert.notEqual(cli.status, 0, "CLI invocation must execute main() rather than exiting 0 silently");
    assert.match(cli.stderr, /has no `latest` release configured/);

    const configPath = join(dir, "versions.json");
    writeFileSync(
      configPath,
      JSON.stringify({ latest: "1.0.0", versions: [{ version: "1.0.0" }, { version: "0.9.0" }] }),
    );
    const outDir = join(dir, "dist");
    const stageDir = join(dir, "stage");
    const calls = [];
    const result = await buildVersions({
      outDir,
      configPath,
      stageDir,
      cacheRoot: join(dir, "cache"),
      runCommand(cmd, args, env) {
        calls.push({ cmd, args, base: env.SITE_BASE, version: env.MAGPIE_SITE_VERSION });
        const outFlag = args.indexOf("--outDir");
        if (outFlag === -1) return;
        const buildOut = args[outFlag + 1];
        mkdirSync(join(buildOut, "docs/guide"), { recursive: true });
        writeFileSync(join(buildOut, ".htaccess"), "ErrorDocument 404 /404.html\n");
        writeFileSync(join(buildOut, "robots.txt"), "User-agent: *\nAllow: /\n");
        const nav = '<a href="/" data-version-target="1.0.0">1.0.0 (latest)</a><a href="/0.9.0/" data-version-target="0.9.0">0.9.0</a>';
        writeFileSync(join(buildOut, "index.html"), `<!doctype html><html><body>${nav}</body></html>`);
        if (env.MAGPIE_SITE_VERSION === "1.0.0") {
          writeFileSync(join(buildOut, "docs/guide/index.html"), `<!doctype html><html><body>${nav}</body></html>`);
        } else {
          mkdirSync(join(buildOut, "skills"), { recursive: true });
          writeFileSync(
            join(buildOut, "skills/index.html"),
            '<!doctype html><meta http-equiv="refresh" content="0;url=/docs"><link rel="canonical" href="https://magpie.apache.org/docs">',
          );
        }
      },
      auditBuildDir() {},
    });

    assert.equal(result.targets, 3);
    assert.deepEqual(
      calls.filter((c) => c.args.includes("--outDir")).map((c) => `${c.version}:${c.base}`),
      ["1.0.0:/", "1.0.0:/1.0.0/", "0.9.0:/0.9.0/"],
    );
    assert.match(readFileSync(join(outDir, "0.9.0/.htaccess"), "utf8"), /^ErrorDocument 404 \/0\.9\.0\/404\.html$/m);
    assert.throws(() => readFileSync(join(outDir, "0.9.0/robots.txt"), "utf8"));
    assert.match(
      readFileSync(join(outDir, "docs/guide/index.html"), "utf8"),
      /<a href="\/0\.9\.0\/" data-version-target="0\.9\.0">0\.9\.0<\/a>/,
    );
    assert.match(
      readFileSync(join(outDir, "1.0.0/docs/guide/index.html"), "utf8"),
      /<a href="\/docs\/guide\/" data-version-target="1\.0\.0">1\.0\.0 \(latest\)<\/a>/,
    );

    // Carrying forward a frozen directory preserves it byte-for-byte without rebuilding.
    const carryFrom = join(dir, "live-publish");
    const carryOut = join(dir, "dist-carried");
    mkdirSync(join(carryFrom, "0.9.0/docs/legacy"), { recursive: true });
    writeFileSync(join(carryFrom, "0.9.0/index.html"), "FROZEN-HOME");
    writeFileSync(join(carryFrom, "0.9.0/docs/legacy/index.html"), "FROZEN-LEGACY");
    const rebuiltCalls = [];
    const carriedResult = await buildVersions({
      outDir: carryOut,
      configPath,
      carryFromDir: carryFrom,
      stageDir: join(dir, "stage-carried"),
      cacheRoot: join(dir, "cache-carried"),
      runCommand(_cmd, args, env) {
        rebuiltCalls.push({ args, base: env.SITE_BASE, version: env.MAGPIE_SITE_VERSION, requireTable: env.MAGPIE_REQUIRE_TOKEN_TABLE });
        const outFlag = args.indexOf("--outDir");
        if (outFlag === -1) return;
        const buildOut = args[outFlag + 1];
        mkdirSync(join(buildOut, "docs/legacy"), { recursive: true });
        writeFileSync(join(buildOut, ".htaccess"), "ErrorDocument 404 /404.html\n");
        const nav = '<a href="/" data-version-target="1.0.0">1.0.0 (latest)</a><a href="/0.9.0/" data-version-target="0.9.0">0.9.0</a>';
        writeFileSync(join(buildOut, "index.html"), `<!doctype html><html><body>${nav}</body></html>`);
        writeFileSync(join(buildOut, "docs/legacy/index.html"), `<!doctype html><html><body>${nav}</body></html>`);
      },
      auditBuildDir() {},
    });
    assert.equal(carriedResult.carried, 1);
    assert.equal(carriedResult.built, 2);
    assert.deepEqual(
      rebuiltCalls.filter((c) => c.args.includes("--outDir")).map((c) => `${c.version}:${c.base}:${c.requireTable}`),
      ["1.0.0:/:0", "1.0.0:/1.0.0/:0"],
    );
    assert.equal(readFileSync(join(carryOut, "0.9.0/index.html"), "utf8"), "FROZEN-HOME");
    assert.equal(readFileSync(join(carryOut, "0.9.0/docs/legacy/index.html"), "utf8"), "FROZEN-LEGACY");
    assert.match(
      readFileSync(join(carryOut, "docs/legacy/index.html"), "utf8"),
      /<a href="\/0\.9\.0\/docs\/legacy\/" data-version-target="0\.9\.0">0\.9\.0<\/a>/,
    );
    const rootVersions = JSON.parse(readFileSync(join(carryOut, "versions.json"), "utf8"));
    assert.deepEqual(rootVersions, {
      latest: "1.0.0",
      versions: [
        { version: "1.0.0", label: "1.0.0 (latest)", homeHref: "/", isLatest: true },
        { version: "0.9.0", label: "0.9.0", homeHref: "/0.9.0/", isLatest: false },
      ],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
