#!/usr/bin/env node
// Until the first release creates apache/magpie's `stable` branch, the install
// commands in the synced docs name a branch that does not exist. While
// src/data/versions.json has a `candidate` and no `latest`, point them at the
// candidate's branch, and say so on each page. Only the synced copy changes,
// never apache/magpie. Setting `latest` ends it; `candidate`, this script and
// its call in sync-docs.sh can then be removed.
//
// Usage: node scripts/install-candidate.mjs <docs-dir>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describeCandidate, installCandidate } from "./versions.mjs";

// A whole ref only: `stable` in `v0-9-stable` or `stable-x` is another branch.
const STABLE_COMMAND = /(apache\/magpie(?:@|#|\/tree\/))stable(?![\w.-])/g;

/** A page with its `stable` install commands pointed at the candidate's branch. */
export function useCandidate(text, candidate) {
  const { version, ref } = candidate;
  const next = text.replace(STABLE_COMMAND, `$1${ref}`);
  if (next === text) return text;
  const until = candidate.test ? "" : ` until \`${version}\` is released`;
  const note = [
    "> [!IMPORTANT]",
    `> ${until ? `${until.trim().replace(/^u/, "U")}, the` : "The"} commands on this page install from \`${ref}\`, ${describeCandidate(candidate)}, in place of \`stable\`.`,
    "> Its content has not passed a release vote, so it is not an Apache release.",
  ].join("\n");
  return next
    // What upstream says about the time before the release, which would
    // contradict the commands.
    .replace(/(until that is out, (?:use|install from) )`main`/g, `$1\`${ref}\``)
    .replace(/^Do not install from (?=(.*))/gm, (advice, rest) => rest.includes(`\`${ref}\``) ? `Apart from \`${ref}\`${until}, do not install from ` : advice)
    .replace(/^# \S.*$/m, (title) => `${title}\n\n${note}`);
}

function main() {
  const docsDir = process.argv[2];
  if (!docsDir) {
    console.error("usage: install-candidate.mjs <docs-dir>");
    process.exit(1);
  }
  const config = JSON.parse(fs.readFileSync(new URL("../src/data/versions.json", import.meta.url), "utf8"));
  const candidate = installCandidate(config, process.env.MAGPIE_SITE_VERSION);
  if (!candidate) {
    console.log("✓ no release candidate to install from; commands left as they are");
    return;
  }
  let count = 0;
  for (const name of fs.readdirSync(docsDir, { recursive: true })) {
    // A design records what was decided, so its examples stay as written.
    if (!name.endsWith(".md") || name.split(path.sep)[0] === "designs") continue;
    const file = path.join(docsDir, name);
    const text = fs.readFileSync(file, "utf8");
    const next = useCandidate(text, candidate);
    if (next === text) continue;
    fs.writeFileSync(file, next);
    count += 1;
  }
  console.log(`✓ install commands use ${candidate.ref}: ${count} page(s)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
