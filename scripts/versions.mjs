/*
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

export const STABLE_SITE_URL = "https://magpie.apache.org";
const DEV_SITE_HOST = "magpie-dev.staged.apache.org";
const DEV_ROBOTS_HEADER = 'Header set X-Robots-Tag "noindex"';

/**
 * Ensure `.htaccess` sets a top-level `X-Robots-Tag: noindex` response header
 * for all development-channel files (HTML, `llms.txt`, etc.).
 */
export function ensureDevRobotsHeader(htaccessContent) {
  if (/^Header set X-Robots-Tag "noindex"$/m.test(htaccessContent)) {
    return htaccessContent;
  }
  return `${htaccessContent.trimEnd()}\n\n# Keep the entire development site out of search results.\n${DEV_ROBOTS_HEADER}\n`;
}

/**
 * Normalize SITE_BASE to always start with "/" and end with "/"
 * (e.g. "/" or "/0.9.0/").
 */
export function normalizeBase(raw = "/") {
  const trimmed = String(raw || "/").trim();
  if (!trimmed || trimmed === "/") return "/";
  const inner = trimmed.replace(/^\/+|\/+$/g, "");
  return inner ? `/${inner}/` : "/";
}

/**
 * Resolve channel, URL, base path, and docs ref from environment variables.
 */
export function resolveSiteChannel(env = process.env) {
  const siteUrl = (env.SITE_URL || STABLE_SITE_URL).replace(/\/+$/, "");
  const base = normalizeBase(env.SITE_BASE || "/");
  let hostname = "";
  try {
    hostname = new URL(siteUrl).hostname;
  } catch {
    hostname = "";
  }
  const channel =
    env.MAGPIE_SITE_CHANNEL === "dev" || hostname === DEV_SITE_HOST
      ? "dev"
      : "stable";
  const isDev = channel === "dev";
  const siteVersion = env.MAGPIE_SITE_VERSION || (isDev ? "main" : "");
  const docsRef = env.MAGPIE_DOCS_BRANCH || (isDev ? "main" : siteVersion || "main");
  return {
    channel,
    isDev,
    siteUrl,
    stableSiteUrl: STABLE_SITE_URL,
    base,
    siteVersion,
    docsRef,
  };
}

/** Parse X.Y.Z semver into [major, minor, patch], or null if invalid. */
export function parseSemver(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version || "").trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Descending semver comparator (newest first). */
export function compareVersionsDesc(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return String(b).localeCompare(String(a));
  for (let i = 0; i < 3; i++) {
    if (pb[i] !== pa[i]) return pb[i] - pa[i];
  }
  return 0;
}

/**
 * Keep only the latest patch release per X.Y minor line, ordered newest first.
 * Preserves any metadata fields on each version entry.
 */
export function latestPatchPerLine(entries = []) {
  const byLine = new Map();
  for (const entry of entries) {
    const parsed = parseSemver(entry?.version);
    if (!parsed) continue;
    const line = `${parsed[0]}.${parsed[1]}`;
    const existing = byLine.get(line);
    if (!existing || compareVersionsDesc(entry.version, existing.version) < 0) {
      byLine.set(line, entry);
    }
  }
  return [...byLine.values()].sort((a, b) => compareVersionsDesc(a.version, b.version));
}

/**
 * Build the version selector options for a versioned site page.
 * Lists the latest patch of each minor line (plus the current version if it
 * is an older patch). Returns [] when fewer than two versions would appear.
 *
 * @param {{ versions?: { version: string; date?: string | null }[]; latest?: string | null; currentVersion?: string }} [options]
 */
export function versionSelectorOptions({
  versions = [],
  latest = null,
  currentVersion = "",
} = {}) {
  const picks = latestPatchPerLine(versions);
  if (
    currentVersion &&
    parseSemver(currentVersion) &&
    !picks.some((entry) => entry.version === currentVersion)
  ) {
    const currentEntry = versions.find((entry) => entry.version === currentVersion) ?? {
      version: currentVersion,
    };
    picks.push(currentEntry);
    picks.sort((a, b) => compareVersionsDesc(a.version, b.version));
  }
  if (picks.length < 2) return [];
  return picks.map((entry) => {
    const isLatest = Boolean(latest && entry.version === latest);
    return {
      version: entry.version,
      label: isLatest ? `${entry.version} (latest)` : entry.version,
      homeHref: isLatest ? "/" : `/${entry.version}/`,
      isLatest,
      isCurrent: entry.version === currentVersion,
    };
  });
}

/**
 * Build the root `/versions.json` catalog shared across `/` and frozen `/X.Y.Z/` subpaths.
 * Lists the latest patch of each minor line; each page merges `currentVersion` client-side
 * so outdated patches (e.g. viewing `/0.9.0/` after `0.9.1` ships) still offer an upgrade link.
 */
export function versionsPayload(config) {
  const latest = config?.latest ?? null;
  const picks = latestPatchPerLine(config?.versions ?? []);
  return {
    latest,
    versions: picks.map((entry) => {
      const isLatest = Boolean(latest && entry.version === latest);
      return {
        version: entry.version,
        label: isLatest ? `${entry.version} (latest)` : entry.version,
        homeHref: isLatest ? "/" : `/${entry.version}/`,
        isLatest,
      };
    }),
  };
}

/**
 * Derive the release install branches (`stable`, `vX`, `vX-Y`) and exact tag
 * from a released `X.Y.Z` version string.
 */
export function releaseBranchRefs(version) {
  const parsed = parseSemver(version);
  if (!parsed) return null;
  const [major, minor] = parsed;
  return {
    stable: "stable",
    major: `v${major}`,
    minor: `v${major}-${minor}`,
    tag: version,
  };
}

/**
 * The ref a release build's install commands use, and the alternatives to name.
 * The root site follows `stable`. A frozen `/X.Y.Z/` page is never rebuilt, so
 * it follows its own `vX-Y` line: `stable` moves on to later releases.
 */
export function installRefs(version, base = "/") {
  const refs = releaseBranchRefs(version);
  if (!refs) return null;
  const major = { ref: refs.major, label: "major line" };
  const tag = { ref: refs.tag, label: "exact release" };
  if (normalizeBase(base) === "/") {
    return {
      ref: refs.stable,
      follows: `Follows the ${refs.stable} branch (currently Apache Magpie ${refs.tag}).`,
      alternatives: [major, { ref: refs.minor, label: "minor line" }, tag],
    };
  }
  const line = refs.minor.slice(1).replace("-", ".");
  return {
    ref: refs.minor,
    follows: `Follows the ${refs.minor} branch, the latest ${line} release.`,
    alternatives: [{ ref: refs.stable, label: "latest release" }, major, tag],
  };
}

/**
 * The release candidate to install from, or null. It stands in for `stable`
 * only until the first release creates that branch: setting `latest` ends it,
 * and a release build (`version`) never uses it. The site of a release test
 * branch (`version` is vX-Y-test) always installs from that branch.
 */
export function installCandidate(config, version = "") {
  const test = /^v(\d+)-(\d+)-test$/.exec(version);
  if (test) return { version: `${test[1]}.${test[2]}`, ref: version, test: true };
  return config?.latest || parseSemver(version) ? null : (config?.candidate ?? null);
}

/** Whether the candidate is a tag under vote (0.9.0-rc1), not the branch it is prepared on. */
const isTagged = (candidate) => /^\d+\.\d+\.\d+-rc\d+$/.test(candidate.ref);

/** What the candidate's ref holds, for the notices that name it. */
export function describeCandidate(candidate) {
  if (candidate.test) return `where the next ${candidate.version} release is tested`;
  return isTagged(candidate) ? "the release candidate being voted on" : "where that release is prepared";
}

/**
 * The apache/magpie ref the published site's docs come from before the first
 * release: the release candidate under vote, so the site describes what is
 * voted on, else main. Releases are built by build-versions.mjs.
 */
export function publishedDocsRef(config) {
  const candidate = installCandidate(config);
  return candidate && isTagged(candidate) ? candidate.ref : "main";
}

/** installRefs' counterpart for a site built while there is a candidate. */
export function candidateRefs(config, version = "") {
  const candidate = installCandidate(config, version);
  if (!candidate) return null;
  return {
    ref: candidate.ref,
    // The release that ends it; a test branch's site has none.
    until: candidate.test ? null : candidate.version,
    description: describeCandidate(candidate),
    follows: isTagged(candidate) ? `Uses ${candidate.ref}.` : `Uses the ${candidate.ref} branch.`,
    alternatives: [{ ref: "main", label: "development version" }],
  };
}

/**
 * Resolve the release displayed on /downloads from versions.json.
 */
export function stableDownloadRelease(config) {
  const latest = config?.latest;
  if (latest) {
    const match = config?.versions?.find((entry) => entry.version === latest);
    return {
      version: latest,
      date: match?.date ?? null,
    };
  }
  return {
    version: config?.downloads?.version ?? "0.1.0",
    date: config?.downloads?.date ?? null,
  };
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const HARNESS_PINNERS = {
  // Claude Code: `apache/magpie@<ref>` (per apache/magpie docs/setup/marketplace-install.md).
  claude: {
    replace: (command, ref) =>
      command.replace(
        /^(\/plugin marketplace add )apache\/magpie(?:@[^\s]+)?/m,
        `$1${ref ? `apache/magpie@${ref}` : "apache/magpie"}`,
      ),
    verifyPinned: (command, ref) =>
      new RegExp(`^/plugin marketplace add apache/magpie${ref ? `@${escapeRegExp(ref)}` : ""}$`, "m").test(command),
  },
  // OpenAI Codex CLI: `apache/magpie@<ref>` (same page); `--ref <ref>` is its older spelling there.
  codex: {
    replace: (command, ref) =>
      command.replace(
        /^(codex plugin marketplace add apache\/magpie)(?:@[^\s]+)?(?: --ref [^\s]+)?$/m,
        `$1${ref ? `@${ref}` : ""}`,
      ),
    verifyPinned: (command, ref) =>
      new RegExp(`^codex plugin marketplace add apache/magpie${ref ? `@${escapeRegExp(ref)}` : ""}$`, "m").test(command),
  },
  // VS Code / GitHub Copilot: `owner/repo#<ref>` GitHub marketplace shorthand
  // (per https://code.visualstudio.com/docs/agents/reference/agent-plugin-reference#_marketplace-source-formats).
  copilot: {
    replace: (command, ref) =>
      command.replace(
        /^(?:https:\/\/github\.com\/)?apache\/magpie(?:#[^\s]+)?$/m,
        ref ? `apache/magpie#${ref}` : "https://github.com/apache/magpie",
      ),
    verifyPinned: (command, ref) =>
      new RegExp(ref ? `^apache/magpie#${escapeRegExp(ref)}$` : "^https://github.com/apache/magpie$", "m").test(command),
  },
  // Google Antigravity: `<repository URL>/tree/<ref>` (same page); it ignores a `#<ref>`.
  antigravity: {
    replace: (command, ref) =>
      command.replace(
        /^(agy plugin install https:\/\/github\.com\/apache\/magpie)(?:\/tree\/[^\s]+)?$/m,
        `$1${ref ? `/tree/${ref}` : ""}`,
      ),
    verifyPinned: (command, ref) =>
      new RegExp(`^agy plugin install https://github.com/apache/magpie${ref ? `/tree/${escapeRegExp(ref)}` : ""}$`, "m").test(command),
  },
  // Cursor's install flow reads from the repository URL without a branch ref.
  cursor: { replace: (command) => command },
};

/**
 * Pin or unpin an agent harness install command to a git ref (e.g. `stable`).
 * Throws if a ref-capable harness command cannot be pinned for a release build,
 * or cleared of its ref for a build from main.
 */
export function pinInstallCommands(harnessId, command, releaseRef) {
  if (!command) return command;
  const pinner = HARNESS_PINNERS[harnessId];
  if (!pinner) return command;
  const next = pinner.replace(command, releaseRef);
  if (pinner.verifyPinned && !pinner.verifyPinned(next, releaseRef)) {
    throw new Error(
      `Failed to ${releaseRef ? `pin ${harnessId} install command to release ref ${releaseRef}` : `unpin ${harnessId} install command`}; synced command format may have changed.`,
    );
  }
  return next;
}
