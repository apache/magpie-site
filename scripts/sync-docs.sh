#!/usr/bin/env bash
# Sync docs from apache/magpie into src/content/docs/
# Runs as prebuild step and locally via `npm run sync-docs`.
set -euo pipefail

REPO="${MAGPIE_DOCS_REPO:-https://github.com/apache/magpie.git}"
BRANCH="${MAGPIE_DOCS_BRANCH:-main}"
DEST="$(dirname "$0")/../src/content/docs"

# macOS's `mktemp -d` (with no template) ignores $TMPDIR and forces a dir under
# /var/folders, which sandboxed environments often disallow. Passing an explicit
# template rooted at $TMPDIR keeps the temp dir inside a writable location on
# both BSD/macOS and GNU/Linux.
TMP="$(mktemp -d "${TMPDIR:-/tmp}/magpie-docs.XXXXXXXX")"
trap 'rm -rf "$TMP"' EXIT

echo "→ Cloning $REPO@$BRANCH (sparse, docs/ + images/ + assets/ + skills/ + plugins/ + tools/ + organizations/)"
# The source repo is public, so no credentials are needed. Disable the credential
# helper for this clone (and persist that into the repo config so the partial-clone
# lazy fetch during `sparse-checkout set` inherits it) — otherwise a system-level
# credential.helper=osxkeychain tries to store into a keychain that is unwritable in
# sandboxed/CI environments and spams `fatal: failed to store: -60008`.
git clone --depth 1 --branch "$BRANCH" --filter=blob:none --sparse \
  --config credential.helper= --config core.autocrlf=false "$REPO" "$TMP" >/dev/null 2>&1
# plugins/ holds the actual skill directories; skills/ is a flat tree of
# symlinks into it, so without plugins/ every one of those symlinks dangles and
# the skill-family counts come out empty.
(cd "$TMP" && git sparse-checkout set docs images assets skills plugins tools organizations >/dev/null)

# Record the apache/magpie commit this build is made from. build.yml passes it
# from the build job to the deploy, which names it in the "publish" commit, so
# the hourly check can tell whether apache/magpie has moved on since the live
# site was built. Not under public/: nothing on the site links to it, and the
# build integrity check rejects a published file nothing references.
SOURCE_FILE="$(dirname "$0")/../src/data/magpie-source.txt"
git -C "$TMP" rev-parse HEAD > "$SOURCE_FILE"
echo "→ Built from apache/magpie@$(cat "$SOURCE_FILE")"

echo "→ Replacing $DEST"
rm -rf "$DEST"
mkdir -p "$DEST"
cp -r "$TMP/docs/." "$DEST/"

# Publish the root-level design principles as a docs page (/docs/principles) so
# the site can link to them locally instead of to GitHub.
if [ -f "$TMP/PRINCIPLES.md" ]; then
  echo "→ Publishing PRINCIPLES.md → $DEST/principles.md"
  cp "$TMP/PRINCIPLES.md" "$DEST/principles.md"
  # PRINCIPLES.md lives at the repo root, so its relative links are root-relative
  # ("docs/vendor-neutrality.md"). Every other file the link rewriter walks came
  # from docs/, and it resolves targets on that assumption — which would turn
  # these into /docs/docs/... . Strip the leading docs/ here, where the fact that
  # this one file came from above docs/ is still known.
  perl -pi -e 's{\]\(docs/}{](}g' "$DEST/principles.md"
else
  echo "⚠ no PRINCIPLES.md in framework checkout; /docs/principles will be missing"
fi

# Publish each tool's README as an on-site docs page (/docs/tools/<name>) so the
# website links to tools internally instead of GitHub. Done before the generic
# link rewrite, which then leaves the absolute GitHub URLs these emit untouched.
echo "→ Publishing tool READMEs → $DEST/tools/<name>/readme.md"
if [ -d "$TMP/tools" ]; then
  node "$(dirname "$0")/sync-tool-docs.mjs" "$TMP" "$DEST"
else
  echo "⚠ no tools/ in framework checkout; /docs/tools/* will be missing"
fi

# Publish the spec-loop's specs as /docs/specs/<name> (scripts/published-dirs.mjs
# lists such directories). Before the link rewrite, which resolves their links
# from where they live upstream.
echo "→ Publishing spec-loop specs → $DEST/specs/<name>.md"
node "$(dirname "$0")/sync-specs.mjs" "$TMP" "$DEST"

ASSET_DEST="$(dirname "$0")/../public/docs-assets"
echo "→ Syncing images/ + assets/ to $ASSET_DEST"
rm -rf "$ASSET_DEST"
mkdir -p "$ASSET_DEST"
# The framework moved its doc images from images/ to assets/; copy both so the
# site keeps working whichever location a given release uses. assets/ also holds
# non-image files (e.g. badge.json) that the site consumes directly.
for src in images assets; do
  if [ -d "$TMP/$src" ]; then
    cp -r "$TMP/$src/." "$ASSET_DEST/"
  fi
done

BASE_PATH="${SITE_BASE:-/}"
BASE_PATH="${BASE_PATH%/}"

echo "→ Rewriting image refs in markdown (../../{images,assets} → ${BASE_PATH}/docs-assets, etc.)"
# perl -i is portable across GNU/Linux and BSD/macOS (sed -i differs between them)
BASE_PATH="$BASE_PATH" find "$DEST" -name '*.md' -exec perl -pi -e '
  my $prefix = $ENV{BASE_PATH} . "/docs-assets/";
  s{\.\./\.\./(?:images|assets)/}{$prefix}g;
  s{\.\./(?:images|assets)/}{$prefix}g;
  s{\((?:images|assets)/}{($prefix}g;
' {} +

# The site renders its own "On this page" column from the heading tree, so the
# doctoc block upstream keeps for GitHub would be a second, redundant table of
# contents sitting on top of every page.
echo "→ Stripping doctoc blocks (the site renders its own page nav)"
# The substitution uses / delimiters, not the s{}{} form the rewrites above
# use: an empty s{...}{} replacement puts a literal {} in the -exec command,
# and GNU find counts that as a second placeholder ("Only one instance of {}
# is supported with -exec ... +") and refuses to run. BSD/macOS find allows it,
# so this only fails on Linux/CI.
find "$DEST" -name '*.md' -exec perl -0777 -pi -e '
  s/<!-- START doctoc.*?<!-- END doctoc.*?-->\s*//gs;
' {} +

# apache/magpie keeps no token counts in the repository (storing them made
# independent skill PRs conflict); the mode-economics page carries a marker
# the website build replaces with its skill-token-count tool's table. Render
# it here, before the link rewrite, so the table's skill links are rewritten
# like any other. See gen-skill-tokens.mjs for what it needs.
echo "→ Rendering the skill token table → $DEST/mode-economics.md"
if [ -d "$TMP/tools/skill-token-count" ]; then
  node "$(dirname "$0")/gen-skill-tokens.mjs" "$TMP" "$DEST/mode-economics.md"
else
  echo "⚠ no tools/skill-token-count in framework checkout; mode-economics.md keeps its marker"
fi

# Temporary, until the first release: see install-candidate.mjs.
echo "→ Pointing install commands at the release candidate, if there is one"
node "$(dirname "$0")/install-candidate.mjs" "$DEST"

echo "→ Rewriting internal .md links in markdown (→ site routes / GitHub)"
node "$(dirname "$0")/rewrite-doc-links.mjs" "$TMP" "$DEST" "${SITE_BASE:-/}"

count=$(find "$DEST" -name '*.md' | wc -l)
echo "✓ Synced $count markdown files into $DEST"

TOOLS_OUT="$(dirname "$0")/../src/data/tools.json"
echo "→ Generating Tools & Capabilities summary → $TOOLS_OUT"
if [ -d "$TMP/tools" ]; then
  node "$(dirname "$0")/gen-tools.mjs" "$TMP" "$TOOLS_OUT"
else
  echo "⚠ no tools/ in framework checkout; leaving existing $TOOLS_OUT untouched"
fi

# The measures listed on /docs/tasks/harden-your-repository, from the
# hardening-audit check pages. Fails the sync if the pages moved or a new
# category has no place on the page.
HARDENING_OUT="$(dirname "$0")/../src/data/hardening.json"
echo "→ Generating repository hardening measures → $HARDENING_OUT"
node "$(dirname "$0")/gen-hardening.mjs" "$TMP" "$HARDENING_OUT"

# Public route reachability and links are checked against the entire build by
# npm run check:built, including generated education and skill-family pages.

# Generate per-contributor Magpie Wrapped stats at build time using GITHUB_TOKEN
# (when available) so /wrapped serves everything from the same origin with zero
# third-party browser requests.
echo "→ Generating Magpie Wrapped snapshot → public/data/wrapped.json"
if [ ! -s "$(dirname "$0")/../public/data/wrapped.json" ]; then
  node "$(dirname "$0")/gen-wrapped.mjs" "$(dirname "$0")/../public/data/wrapped.json"
else
  echo "→ Keeping existing public/data/wrapped.json"
fi

# Self-host the minimal Pyodide runtime used by /wrapped so it runs entirely
# client-side from the same origin (satisfying ASF CSP and privacy policy)
# without committing large third-party binaries to git.
PYODIDE_VERSION="${PYODIDE_VERSION:-0.27.5}"
PYODIDE_DEST="$(dirname "$0")/../public/pyodide"
PYODIDE_BASE="https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full"
echo "→ Syncing Pyodide ${PYODIDE_VERSION} runtime → $PYODIDE_DEST"
mkdir -p "$PYODIDE_DEST"
for file in pyodide.js pyodide.asm.js pyodide.asm.wasm python_stdlib.zip pyodide-lock.json; do
  if [ ! -s "$PYODIDE_DEST/$file" ]; then
    curl -fsSL "$PYODIDE_BASE/$file" -o "$PYODIDE_DEST/$file"
  fi
done
