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

const HARNESS_PINNERS = {
  claude(command, releaseTag) {
    const target = releaseTag ? `apache/magpie@${releaseTag}` : "apache/magpie";
    return command.replace(
      /^(\/plugin marketplace add )apache\/magpie(?:@[^\s]+)?/m,
      `$1${target}`,
    );
  },
  codex(command, releaseTag) {
    const suffix = releaseTag ? ` --ref ${releaseTag}` : "";
    return command.replace(
      /^(codex plugin marketplace add apache\/magpie)(?: --ref [^\s]+)?/m,
      `$1${suffix}`,
    );
  },
  copilot(command, releaseTag) {
    const target = releaseTag
      ? `apache/magpie#${releaseTag}`
      : "https://github.com/apache/magpie";
    return command.replace(
      /^(?:https:\/\/github\.com\/)?apache\/magpie(?:#[^\s]+)?$/m,
      target,
    );
  },
  // Antigravity and Cursor install flows read from the repository URL without a tag ref.
  antigravity(command) {
    return command;
  },
  cursor(command) {
    return command;
  },
};

/**
 * Pin or unpin an agent harness install command according to release tag.
 */
export function pinInstallCommands(harnessId, command, releaseTag) {
  if (!command) return command;
  const pinner = HARNESS_PINNERS[harnessId];
  return pinner ? pinner(command, releaseTag) : command;
}
