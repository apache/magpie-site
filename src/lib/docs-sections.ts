// Curated nav grouping — mirrors the landing's skill families. "_root" holds
// the top-level getting-started docs. Unlisted groups fall to the end.
export const GROUP_META: Record<string, { label: string; order: number }> = {
  _root: { label: "Concepts", order: 0 },
  // Working on Magpie itself, rather than what it does. These are top-level
  // docs/*.md pages like the concepts, split out of _root into their own
  // section (see UPDATING_PAGES).
  _updating: { label: "Updating Magpie", order: 0.25 },
  // quick-start.md + docs/quick-start/ form one branch: the walkthrough is the
  // section's overview and the reference pages hang off it — including
  // quick-start/README.md, which is a row of its own (see SELF_NAMED_SECTIONS).
  // Labelled as the documents name themselves (see H1_LABEL_SECTIONS).
  "quick-start": { label: "Quick start", order: 0.5 },
  education: { label: "Education", order: 1 },
  // The training module is a self-contained sub-section of education (an
  // LMS-neutral course wrapping the progression pages); give it its own
  // sidebar heading so its README is one Overview, not a second one folded
  // into Education. See NESTED_GROUPS.
  "education/training": { label: "Training", order: 1.5 },
  setup: { label: "Setup", order: 2 },
  security: { label: "Security reports", order: 3 },
  "pr-management": { label: "Pull requests", order: 4 },
  "issue-management": { label: "Issue management", order: 5 },
  "repo-health": { label: "Repository health", order: 6 },
  "release-management": { label: "Releases", order: 7 },
  mentoring: { label: "Mentoring", order: 8 },
  "contributor-growth": { label: "Committer readiness and onboarding", order: 9 },
  pairing: { label: "Local code review", order: 10 },
  adapters: { label: "Harness adapters", order: 11 },
  tools: { label: "Tools", order: 12 },
  rfcs: { label: "RFCs", order: 13 },
  // Without an entry here a section falls back to its prettified directory
  // name, which renders lowercase in the sidebar (section headings, unlike
  // page links, are not title-cased by CSS).
  "skill-sources": { label: "External skill sources", order: 14 },
  utilities: { label: "Skill tools", order: 15 },
  // What the shipped system does (the spec-loop's specs, synced from
  // tools/spec-loop/specs/), then why it is shaped that way.
  specs: { label: "Specs", order: 16 },
  designs: { label: "Designs", order: 17 },
};

// The label a search result shows for its section: the sidebar's own name for
// it, so "Repository health" reads the same in both places.
export const sectionLabel = (slug: string): string => {
  const parts = slug.split("/");
  if (parts.length === 1) return "Getting started";
  const nested = parts.slice(0, 2).join("/");
  return GROUP_META[nested]?.label ?? GROUP_META[parts[0]]?.label ?? parts[0].replaceAll("-", " ");
};
