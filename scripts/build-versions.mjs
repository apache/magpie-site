#!/usr/bin/env node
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

// Build and assemble the versioned production site from src/data/versions.json:
//   - `/` from `latest` release tag (SITE_BASE=/)
//   - `/<version>/` for every entry in `versions` from its release tag (SITE_BASE=/<version>/)
//
// After all versions are assembled into the output directory, rewrites every
// version selector link (`[data-version-target]`) to point to the matching page
// in the target version when that page exists, falling back to the target
// version's home page otherwise.

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkBuilt } from "./quality/check-built.mjs";
import { STABLE_SITE_URL, versionsPayload } from "./versions.mjs";

function walkHtml(dir, prefix = "", out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, rel, out);
    else if (entry.isFile() && entry.name.endsWith(".html")) out.push(rel);
  }
  return out;
}

function pageUrlFromRel(prefix, pageRel) {
  const cleanPrefix = prefix ? `/${prefix}` : "";
  if (pageRel === "index.html") return `${cleanPrefix}/`;
  if (pageRel.endsWith("/index.html")) return `${cleanPrefix}/${pageRel.slice(0, -"/index.html".length)}/`;
  if (pageRel.endsWith(".html")) return `${cleanPrefix}/${pageRel.slice(0, -".html".length)}`;
  return `${cleanPrefix}/${pageRel}`;
}

/**
 * Rewrite every `<a data-version-target="X" href="...">` in `outDir` to link
 * to the matching page under `X` when it exists, or `X`'s home page otherwise.
 * Directories listed in `skipVersions` keep their carried-forward HTML untouched.
 */
export function linkVersionSelectors(outDir, config, { skipVersions = new Set() } = {}) {
  const latest = config?.latest ?? null;
  const knownVersions = new Set((config?.versions ?? []).map((entry) => entry.version));
  const htmlFiles = walkHtml(outDir);
  const existing = new Set(htmlFiles);

  let updated = 0;
  for (const rel of htmlFiles) {
    const firstSeg = rel.split("/")[0];
    const currentIsVersioned = knownVersions.has(firstSeg);
    if (currentIsVersioned && skipVersions.has(firstSeg)) continue;
    const pageRel = currentIsVersioned ? rel.slice(firstSeg.length + 1) : rel;

    const full = join(outDir, rel);
    const src = readFileSync(full, "utf8");
    if (!src.includes("data-version-target=")) continue;

    const next = src.replace(
      /<a\b[^>]*\bdata-version-target="([^"]+)"[^>]*>/g,
      (tag, targetVersion) => {
        const targetPrefix = targetVersion === latest ? "" : targetVersion;
        const candidateRel = targetPrefix ? `${targetPrefix}/${pageRel}` : pageRel;
        const resolvedHref = existing.has(candidateRel)
          ? pageUrlFromRel(targetPrefix, pageRel)
          : pageUrlFromRel(targetPrefix, "index.html");
        return tag.replace(/\bhref="[^"]*"/, `href="${resolvedHref}"`);
      },
    );
    if (next !== src) {
      writeFileSync(full, next);
      updated += 1;
    }
  }
  return updated;
}

/**
 * Patch `.htaccess` inside a versioned subpath directory so `ErrorDocument 404`
 * resolves to `/<version>/404.html`, and drop subpath `robots.txt`.
 */
export function finalizeSubpathDir(subDir, version) {
  const htaccess = join(subDir, ".htaccess");
  if (existsSync(htaccess)) {
    const content = readFileSync(htaccess, "utf8").replace(
      /^ErrorDocument 404 \/404\.html$/m,
      `ErrorDocument 404 /${version}/404.html`,
    );
    writeFileSync(htaccess, content);
  }
  for (const name of ["robots.txt", "versions.json"]) {
    const rootOnly = join(subDir, name);
    if (existsSync(rootOnly)) rmSync(rootOnly);
  }
  for (const rel of walkHtml(subDir)) {
    const full = join(subDir, rel);
    const html = readFileSync(full, "utf8");
    if (!html.includes('http-equiv="refresh"')) continue;
    const prefix = `/${version}`;
    const updated = html
      .replace(/(<meta\s+http-equiv="refresh"\s+content="0;url=)(\/[^"]*)"/gi, (_, head, target) =>
        target.startsWith(`${prefix}/`) ? `${head}${target}"` : `${head}${prefix}${target}"`,
      )
      .replace(/(<a\s+href=")(\/[^"]*)"/gi, (_, head, target) =>
        target.startsWith(`${prefix}/`) ? `${head}${target}"` : `${head}${prefix}${target}"`,
      )
      .replace(/(<link\s+rel="canonical"\s+href="https:\/\/magpie\.apache\.org)(\/[^"]*)"/gi, (_, head, target) =>
        target.startsWith(`${prefix}/`) ? `${head}${target}"` : `${head}${prefix}${target}"`,
      );
    if (updated !== html) writeFileSync(full, updated);
  }
}

function run(cmd, args, env) {
  const result = spawnSync(cmd, args, {
    stdio: "inherit",
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", ...env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

export async function buildVersions({
  outDir = resolve("dist"),
  configPath = resolve("src/data/versions.json"),
  carryFromDir = null,
  repo = process.env.MAGPIE_DOCS_REPO || "https://github.com/apache/magpie.git",
  stageDir = resolve(".builds/versioned-stage"),
  cacheRoot = resolve("node_modules/.cache/magpie-versioned"),
  runCommand = run,
  auditBuildDir = (dir, options) => checkBuilt(process.cwd(), dir, options),
} = {}) {
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  if (!config.latest) {
    throw new Error(`${configPath} has no \`latest\` release configured.`);
  }

  rmSync(stageDir, { recursive: true, force: true });
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });

  const targets = [
    { version: config.latest, base: "/", dest: outDir },
    ...(config.versions ?? []).map((entry) => ({
      version: entry.version,
      base: `/${entry.version}/`,
      dest: join(outDir, entry.version),
    })),
  ];

  const frozenVersions = new Set();
  let builtCount = 0;
  for (const target of targets) {
    const carriedSource =
      target.base !== "/" && carryFromDir ? join(carryFromDir, target.version) : null;
    if (carriedSource && existsSync(join(carriedSource, "index.html"))) {
      console.log(`\n==> Carrying forward frozen ${target.base} from ${carriedSource}`);
      mkdirSync(target.dest, { recursive: true });
      cpSync(carriedSource, target.dest, { recursive: true });
      frozenVersions.add(target.version);
      continue;
    }

    const buildOut = join(stageDir, target.base === "/" ? "root" : target.version);
    const env = {
      MAGPIE_DOCS_REPO: repo,
      MAGPIE_DOCS_BRANCH: target.version,
      MAGPIE_SITE_CHANNEL: "stable",
      MAGPIE_SITE_VERSION: target.version,
      MAGPIE_REQUIRE_TOKEN_TABLE: "0",
      SITE_URL: STABLE_SITE_URL,
      SITE_BASE: target.base,
      MAGPIE_CACHE_DIR: join(cacheRoot, target.base === "/" ? "root" : target.version),
    };
    console.log(`\n==> Building ${target.base} from tag ${target.version}`);
    runCommand("bash", ["scripts/sync-docs.sh"], env);
    runCommand(process.execPath, ["node_modules/astro/bin/astro.mjs", "build", "--force", "--outDir", buildOut], env);
    if (target.base !== "/") finalizeSubpathDir(buildOut, target.version);
    await auditBuildDir(buildOut, { base: target.base, allowVersionTargets: true });
    mkdirSync(target.dest, { recursive: true });
    cpSync(buildOut, target.dest, { recursive: true });
    builtCount += 1;
  }

  writeFileSync(join(outDir, "versions.json"), `${JSON.stringify(versionsPayload(config), null, 2)}\n`);
  const rewritten = linkVersionSelectors(outDir, config, { skipVersions: frozenVersions });
  console.log(
    `✓ Assembled ${targets.length} version path(s) (${builtCount} built, ${frozenVersions.size} carried forward) into ${outDir} (updated version links in ${rewritten} page(s))`,
  );
  return { targets: targets.length, built: builtCount, carried: frozenVersions.size, rewritten };
}

async function main() {
  const args = process.argv.slice(2);
  const outArg = args.find((arg) => arg.startsWith("--out="))?.slice(6) ?? "dist";
  const configArg = args.find((arg) => arg.startsWith("--config="))?.slice(9) ?? "src/data/versions.json";
  const carryArg = args.find((arg) => arg.startsWith("--carry-from="))?.slice(13) ?? null;
  await buildVersions({
    outDir: resolve(outArg),
    configPath: resolve(configArg),
    carryFromDir: carryArg ? resolve(carryArg) : null,
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
