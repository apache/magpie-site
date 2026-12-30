#!/usr/bin/env node
// Generate the repository hardening measures list from an apache/magpie checkout.
//
// The "Harden your repository" task page lists every measure the hardening
// audit checks, grouped by what it protects. Each measure has a check page in
// the hardening-audit skill whose first heading is "# <ID> · <short title>";
// those pages are the source, so the list follows the catalogue as it grows.
// Invoked by scripts/sync-docs.sh after the framework is checked out.
//
// A category that the grouping below does not know fails the run: a new kind
// of measure must be placed deliberately, not dropped from the page.
//
// Usage: node gen-hardening.mjs <magpie-root> <out-json>

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const CHECKS_DIR = "plugins/magpie-repo-health/skills/hardening-audit/checks";
const DOCS_REF = process.env.MAGPIE_DOCS_BRANCH || "main";
const BLOB = `https://github.com/apache/magpie/blob/${DOCS_REF}`;

// Areas in reading order; each holds the catalogue categories it covers.
export const AREAS = [
  { label: "Code and review", categories: [["BR", "Branches, review and merge"]] },
  { label: "CI pipeline", categories: [["WF", "Workflows and Actions"]] },
  { label: "Secrets and cloud", categories: [["SC", "Secrets and credentials"], ["CL", "Cloud providers"]] },
  { label: "Supply chain", categories: [["DP", "Dependencies"], ["RL", "Release and publishing"]] },
  { label: "Disclosure and monitoring", categories: [["CC", "Contact channel"], ["MN", "Monitoring"]] },
  { label: "ASF repositories only", categories: [["ASF", "Apache Software Foundation settings"]] },
];

const HEADING = /^# (H-([A-Z]+)-(\d{2})) · (.+)$/m;

export function readMeasures(root) {
  const dir = join(root, CHECKS_DIR);
  return readdirSync(dir).filter(name => /^H-[A-Z]+-\d{2}\.md$/.test(name)).map(name => {
    const match = readFileSync(join(dir, name), "utf8").match(HEADING);
    if (!match || `${match[1]}.md` !== name) throw new Error(`${CHECKS_DIR}/${name}: expected a first heading "# ${name.slice(0, -3)} · <title>"`);
    return { id: match[1], category: match[2], number: Number(match[3]), title: match[4].trim(), href: `${BLOB}/${CHECKS_DIR}/${name}` };
  });
}

export function groupMeasures(measures) {
  const known = new Set(AREAS.flatMap(area => area.categories.map(([id]) => id)));
  const unknown = [...new Set(measures.map(m => m.category).filter(c => !known.has(c)))];
  if (unknown.length) throw new Error(`hardening categories without an area: ${unknown.join(", ")}; add them to AREAS in scripts/gen-hardening.mjs`);
  const areas = AREAS.map(area => ({
    label: area.label,
    categories: area.categories.map(([id, label]) => ({
      id: `H-${id}`,
      label,
      measures: measures.filter(m => m.category === id).sort((a, b) => a.number - b.number).map(({ id, title, href }) => ({ id, title, href })),
    })).filter(category => category.measures.length),
  })).filter(area => area.categories.length);
  if (!areas.length) throw new Error(`no hardening measures found in ${CHECKS_DIR}`);
  return { areas };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [root, out] = process.argv.slice(2);
  const data = groupMeasures(readMeasures(root));
  writeFileSync(out, JSON.stringify(data, null, 2) + "\n");
  const count = data.areas.flatMap(a => a.categories).reduce((n, c) => n + c.measures.length, 0);
  console.log(`✓ ${count} hardening measures → ${out}`);
}
