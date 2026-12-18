// Which specs and designs concern which skill family, so every family Overview
// can list them the same way. Upstream overviews mention them (or not) in their
// own words; the site adds one uniform "Specs and designs" list after the
// overview text, built here.

// The skill families: sections whose Overview gets the list. Tools, RFCs and
// adapters are reference sections, not families.
export const FAMILY_SECTIONS = [
  "setup", "pr-management", "issue-management", "security", "repo-health",
  "release-management", "mentoring", "contributor-growth", "pairing", "utilities",
] as const;
const FAMILIES = new Set<string>(FAMILY_SECTIONS);

// A family whose plugin is named differently from its docs directory: the map
// apache/magpie's spec-family-coverage check (tools/spec-inventory) uses too.
const PLUGIN_FAMILY: Record<string, string> = { issue: "issue-management" };

// Families a design concerns that its own header does not name. Most designs
// say so in a `**Family:**` line or a `Scope` row (read by familiesNamed); these
// carry neither, or name a skill (`security-issue-sync`) rather than its
// family. Keyed by topic, without the date.
const DESIGN_FAMILIES: Record<string, string[]> = {
  "install-adopt-upgrade": ["setup"],
  "body-owned-config-layers": ["setup"],
  "reproducible-releases": ["release-management"],
  "adversarial-review": ["pr-management"],
  "security-tracker-backends": ["security"],
  "issue-sync-bulk-summary-email": ["security"],
};

const designTopic = (slug: string): string =>
  slug.split("/").pop()!.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/-design$/, "");

// Families a design's header names: backticked family names on its
// `**Family:**` line or in its `| **Scope** |` row.
const familiesNamed = (body: string): string[] => {
  const head = body.split("\n").slice(0, 25)
    .filter((line) => /^\*\*Family:\*\*|^\|\s*\*\*Scope\*\*/.test(line))
    .join(" ");
  return [...head.matchAll(/`([a-z-]+)`/g)].map((m) => m[1]).filter((f) => FAMILIES.has(f));
};

// A spec's "Where it lives" section: the paths the spec-loop maps to it.
const whereItLives = (body: string): string => {
  const m = body.match(/^## Where it lives\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m);
  return m ? m[1] : "";
};

// The family a spec is the spec of. A family spec names its plugin first, on a
// "- Plugin: `plugins/magpie-<family>/`" line; apache/magpie's
// spec-family-coverage check keeps one such spec for every family, so the
// spec-loop refreshes it whenever the family changes.
const specFamily = (body: string): string | undefined => {
  const m = whereItLives(body).match(/^- Plugin: `plugins\/magpie-([a-z-]+)\/`/m);
  return m ? (PLUGIN_FAMILY[m[1]] ?? m[1]) : undefined;
};

// Whether a spec's "Where it lives" names the family's docs or skills. Not
// just its plugin: nearly every spec keeps an adopter template in
// plugins/magpie-setup/, and that does not make it a setup spec.
const specMentions = (body: string, family: string): boolean => {
  const plugin = Object.keys(PLUGIN_FAMILY).find((p) => PLUGIN_FAMILY[p] === family) ?? family;
  const where = whereItLives(body);
  return where.includes(`plugins/magpie-${plugin}/skills/`) || where.includes(`docs/${family}/`);
};

export type FamilyDoc = { slug: string; title: string };
type Entry = { slug: string; title: string; body: string };

/**
 * What one family's Overview lists: the family's spec, the other specs whose
 * code or docs live in the family, then each design that concerns it (oldest
 * first, the order the Designs index uses).
 */
export function familyDocs(family: string, docs: Entry[]): { spec?: FamilyDoc; specs: FamilyDoc[]; designs: FamilyDoc[] } {
  const pick = ({ slug, title }: Entry): FamilyDoc => ({ slug, title });
  const allSpecs = docs.filter((d) => d.slug.startsWith("specs/") && d.slug !== "specs/readme");
  const spec = allSpecs.find((d) => specFamily(d.body) === family);
  const specs = allSpecs
    .filter((d) => d !== spec && specMentions(d.body, family))
    .sort((a, b) => a.title.localeCompare(b.title));
  const designs = docs
    .filter((d) => d.slug.startsWith("designs/") && d.slug !== "designs/readme")
    .filter((d) => [...familiesNamed(d.body), ...(DESIGN_FAMILIES[designTopic(d.slug)] ?? [])].includes(family))
    .sort((a, b) => a.slug.localeCompare(b.slug));
  return { spec: spec && pick(spec), specs: specs.map(pick), designs: designs.map(pick) };
}
