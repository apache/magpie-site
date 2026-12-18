#!/usr/bin/env node
// Rewrite GitHub-relative `.md` links in the synced docs so they work on the
// rendered site. The markdown is authored for apache/magpie's repo layout
// (e.g. `modes.md`, `setup/README.md`, `../MISSION.md`), which does not match
// the site: routes are lowercased and extensionless, and files above docs/
// (README, MISSION, …) are not published here at all.
//
//   link resolving inside docs/  -> site route   (<base>/docs/<slug>)
//   link resolving outside docs/ -> GitHub source (its real path in <magpie-root>)
//
// (The site's documentation lives under the /docs route; per-tool READMEs are
// published beneath it at /docs/tools/<name>.)
//
// Usage: node scripts/rewrite-doc-links.mjs <magpie-root> <docs-dir> [base]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { githubSourceUrl } from "./github-source.mjs";
import { publishedPathOf, repoDirOf } from "./published-dirs.mjs";

/**
 * The site URL for one link in a synced doc, or null to leave the link as is.
 * @param {string} target  the link as written, e.g. `../modes.md#triage`
 * @param {string} currentDir  the linking file's directory, relative to docs/
 * @param {{ root: string, base: string }} opts  the magpie checkout, and the
 *   site base without its trailing slash
 */
export function rewriteTarget(target, currentDir, { root, base }) {
  if (!target || /^(https?:|mailto:|tel:|#|\/)/i.test(target)) return null;
  const hashAt = target.indexOf("#");
  const rawPath = hashAt === -1 ? target : target.slice(0, hashAt);
  const hash = hashAt === -1 ? "" : target.slice(hashAt);
  if (!rawPath) return null;
  // A page copied from outside docs/ (a spec, see published-dirs.mjs) links
  // relative to where it really lives, so resolve from there.
  const repoPath = path.posix.normalize(
    path.posix.join(repoDirOf(currentDir), rawPath),
  );
  // A `.md` page the site publishes (anything in docs/, and the directories
  // in published-dirs.mjs) becomes an on-site route; every other repo-relative
  // target (a doc directory, or a file/dir above docs/ such as ../../skills/,
  // ../tools/vcs/, ../../MISSION.md) has no page here, so it points at its
  // GitHub source.
  const published = /\.md$/i.test(rawPath) ? publishedPathOf(repoPath) : null;
  if (published !== null) {
    const slug = published.replace(/\.md$/i, "").toLowerCase();
    // The framework overview is published at /docs/about, beside the /docs
    // landing page (DOC_ROUTES in src/lib/site.ts).
    if (slug === "index") return `${base}/docs/about${hash}`;
    return `${base}/docs/${slug}${hash}`;
  }
  return githubSourceUrl(root, repoPath, hash);
}

function main() {
  const root = process.argv[2];
  const docsDir = process.argv[3];
  const base = (process.argv[4] || process.env.SITE_BASE || "/").replace(/\/$/, "");

  if (!root || !docsDir) {
    console.error("usage: rewrite-doc-links.mjs <magpie-root> <docs-dir> [base]");
    process.exit(1);
  }

  let changed = 0;
  const rewriteFile = (file) => {
    const rel = path.relative(docsDir, file).split(path.sep).join("/");
    const currentDir = path.posix.dirname(rel) === "." ? "" : path.posix.dirname(rel);
    const src = fs.readFileSync(file, "utf8");
    // inline markdown links: ](target) — targets here never contain spaces/parens
    const out = src.replace(/\]\(([^)\s]+)\)/g, (m, target) => {
      const next = rewriteTarget(target, currentDir, { root, base });
      return next ? `](${next})` : m;
    });
    if (out !== src) {
      fs.writeFileSync(file, out);
      changed += 1;
    }
  };
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".md")) rewriteFile(full);
    }
  };

  walk(docsDir);
  console.log(`✓ rewrote internal .md links in ${changed} doc file(s)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
