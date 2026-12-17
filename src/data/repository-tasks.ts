// Repository health tasks: jobs maintainers come to Magpie for whose
// instructions are spread over a family overview. Each gets a site-owned docs
// page under /docs/repo-health/, a row in the Repository health section of the
// docs sidebar and the homepage's Repository health section. Skill details and
// example runs stay in the synced family docs, which these pages link to.

import { DOCS_REF, SOURCE_REPO } from "../lib/channel";

export const REPOSITORY_PREPARATION_PROMPT = "Prepare this repository for agentic contributions. Score it first, then propose each change for my approval.";

type Family = { label: string; plugin: string; install: string; overview: string };

export type RepositoryTask = {
  slug: string;
  title: string;
  /** One statement per paragraph. */
  summary: string[];
  problems: string[];
  outcomes: string[];
  prompt: string;
  families: Family[];
  /** `plugin` names the family plugin, for the skill's slash command. */
  skills: { name: string; plugin: string; purpose: string; href: string }[];
  status?: string;
  /** Lists the hardening measures generated from the audit's check pages. */
  listsHardeningMeasures?: boolean;
};

const REPO_HEALTH: Family = { label: "Repository health", plugin: "magpie-repo-health", install: "/docs/repo-health/install", overview: "/docs/repo-health/readme" };
const UTILITIES: Family = { label: "Skill tools", plugin: "magpie-utilities", install: "/docs/utilities/install", overview: "/docs/utilities/readme" };

export const REPOSITORY_TASKS: RepositoryTask[] = [
  {
    slug: "harden-your-repository",
    title: "Harden your repository",
    summary: ["Control who can push to protected branches and publish releases.", "Keep your secrets and cloud accounts out of reach of untrusted pull requests."],
    problems: [
      "Anyone with write access can tag a release.",
      "A leaked token still works months later.",
      "A stranger’s pull request can read your secrets.",
      "Malware ships to your users under your name.",
    ],
    outcomes: [
      "The hardening measures that apply to your repository are listed.",
      "Each gap goes to someone who can fix it: you, your organisation’s admins or ASF Infra.",
      "Measures you skip keep a recorded reason.",
      "File fixes arrive as one local commit, and you approve the pull request before any push.",
    ],
    prompt: "Check how this repository is set up against the hardening catalogue. Show me the gaps, then draft the fixes for my approval.",
    families: [REPO_HEALTH],
    skills: [
      { name: "hardening-audit", plugin: REPO_HEALTH.plugin, purpose: "Finds the hardening measures that apply to the repository and who can change each one.", href: "/docs/repo-health/readme#repo-hardening-audit-experimental" },
      { name: "hardening-apply", plugin: REPO_HEALTH.plugin, purpose: "Turns the gaps into file changes and a pull request for you to approve.", href: "/docs/repo-health/readme#repo-hardening-apply-experimental" },
      { name: "workflow-security-audit", plugin: REPO_HEALTH.plugin, purpose: "Finds injection, excessive permissions and unpinned actions in GitHub Actions workflows.", href: "/docs/repo-health/readme#workflow-security-audit-experimental" },
    ],
    listsHardeningMeasures: true,
    status: "Experimental. The audit lists the measures that apply to your repository; its checks for each measure are still being added.",
  },
  {
    slug: "optimize-for-agents",
    title: "Optimize for agents",
    summary: ["Tell agents once how your project works: how to build and test, what a good change looks like, and which rules never to break.", "Every contributor’s agent follows your guidance and spends fewer tokens doing it.", "Harness your contributors’ tokens to do what you want."],
    problems: [
      "Your rules are scattered across many files.",
      "Each agent reads a different one.",
      "Long instructions burn tokens every session.",
      "Your rules get skipped anyway.",
    ],
    outcomes: [
      "Every contributor’s agent follows your guidance, whichever agent it is.",
      "Each session spends fewer tokens, and no rule is lost.",
      "Your project’s own skills stay within budget.",
      "Contributors know how AI-assisted work is disclosed, reviewed and credited.",
    ],
    prompt: REPOSITORY_PREPARATION_PROMPT,
    families: [UTILITIES],
    skills: [
      { name: "prepare-for-agents", plugin: UTILITIES.plugin, purpose: "Scores how ready the repository is and proposes each change, with or without adopting Magpie.", href: `${SOURCE_REPO}/blob/${DOCS_REF}/plugins/magpie-utilities/skills/prepare-for-agents/SKILL.md` },
      { name: "optimize-agents-md", plugin: UTILITIES.plugin, purpose: "Makes AGENTS.md and CLAUDE.md cheaper to load and proves every rule survives.", href: `${SOURCE_REPO}/blob/${DOCS_REF}/plugins/magpie-utilities/skills/optimize-agents-md/SKILL.md` },
      { name: "optimize-skill", plugin: UTILITIES.plugin, purpose: "Makes your project’s own skills leaner without changing what they do.", href: `${SOURCE_REPO}/blob/${DOCS_REF}/plugins/magpie-utilities/skills/optimize-skill/SKILL.md` },
    ],
  },
  {
    slug: "cut-ci-time",
    title: "Cut your CI time",
    summary: ["Stop pull requests queuing for runners.", "Find the CI work that costs time without adding coverage, and decide what to cut first."],
    problems: [
      "Every pull request waits for runners.",
      "Failing setup steps burn retries.",
      "The same checks run twice after a merge.",
      "Nobody knows which jobs are worth their cost.",
    ],
    outcomes: [
      "A prioritised plan, from broken jobs to changes that need community agreement.",
      "Every finding points to the workflow line and the runs behind it.",
      "Each change comes with its estimated saving.",
      "The plan is split into pull requests you can review one at a time.",
    ],
    prompt: "Review this repository’s GitHub Actions workflows and last week’s runs, and give me a prioritised plan to cut CI time.",
    families: [REPO_HEALTH],
    skills: [
      { name: "workflow-optimization", plugin: REPO_HEALTH.plugin, purpose: "Reviews workflows and seven days of runs against the ASF Infra optimization practices.", href: "/docs/repo-health/readme#workflow-optimization-experimental" },
      { name: "ci-runner-audit", plugin: REPO_HEALTH.plugin, purpose: "Finds retired runner labels and runner architecture mismatches.", href: "/docs/repo-health/readme#ci-runner-audit-experimental" },
      { name: "flaky-test-triage", plugin: REPO_HEALTH.plugin, purpose: "Separates flaky jobs from real regressions so retries stop hiding failures.", href: "/docs/repo-health/readme#flaky-test-triage-experimental" },
    ],
  },
];

export const taskHref = (task: RepositoryTask) => `/docs/repo-health/${task.slug}`;
export const skillCommand = (skill: RepositoryTask["skills"][number]) => `/${skill.plugin}:${skill.name}`;
export const taskBySlug = (slug: string) => REPOSITORY_TASKS.find((task) => task.slug === slug)!;
