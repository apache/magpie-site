// Directories of apache/magpie, outside docs/, that the site publishes as docs
// pages: `site` is the directory under src/content/docs (and so under /docs/),
// `repo` the directory it is copied from. scripts/sync-docs.sh copies them,
// scripts/rewrite-doc-links.mjs resolves their relative links from where they
// really live and points links to them at their pages, and the docs page sends
// "Edit on GitHub" to the real file.
//
// The spec-loop's specs describe what the shipped system does; the loop keeps
// them current, so they are published from there rather than copied into docs/.
export const PUBLISHED_DIRS = [{ site: "specs", repo: "tools/spec-loop/specs" }];

/** The repository directory a docs-relative directory was copied from. */
export function repoDirOf(docsDir) {
  for (const { site, repo } of PUBLISHED_DIRS) {
    if (docsDir === site || docsDir.startsWith(`${site}/`)) return repo + docsDir.slice(site.length);
  }
  return docsDir ? `docs/${docsDir}` : "docs";
}

/** The docs-relative path a repository path is published at, or null. */
export function publishedPathOf(repoPath) {
  if (repoPath.startsWith("docs/")) return repoPath.slice("docs/".length);
  for (const { site, repo } of PUBLISHED_DIRS) {
    if (repoPath.startsWith(`${repo}/`)) return site + repoPath.slice(repo.length);
  }
  return null;
}
