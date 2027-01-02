# What is Apache Magpie?

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/about/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/index.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

Join the community through the [Apache Magpie mailing lists](/docs/mailing-lists).

Apache Magpie is an AI assistant for open-source project maintainers. It handles the repetitive parts of running a project — triaging issues, reviewing PRs, onboarding contributors, managing security reports, cutting releases — so maintainers can spend their time on design, relationships, and the work that actually requires a human.

**The agent proposes. The human decides.** Magpie never merges, never pushes, never sends mail, never flips a label without a maintainer confirming first.

**Before you start**, check what the skills need to run — an agent, a mail
backend, tracker access: [prerequisites](/docs/quick-start/prerequisites). The
[quick start](/docs/quick-start) is two commands once those are in place.

---

## How it works

Magpie provides **skills** — step-by-step workflows an AI agent follows. You pick which skills your project uses. The agent reads your issues, PRs, or security reports, does the analysis, and drafts a response. You review it and hit "go" (or don't).

Five **modes** describe what the agent can do, from low-risk to high:

| Mode | What it does | Status |
|---|---|---|
| **Agentic Triage** | Classify issues/PRs, spot duplicates, propose labels | Stable |
| **Agentic Mentoring** | Help contributors with conventions, point to examples | Experimental |
| **Agentic Drafting** | Write a code fix or a PR for you to review | Stable (security) |
| **Agentic Pairing** | Self-review your own code before submitting | Experimental |
| **Agentic Autonomous** | Propose routine changes for merge, with each merge confirmed by a maintainer | Off (deliberately) |

Each project picks the modes that fit. You can run just Agentic Triage and nothing else.

---

## Need help with one of these? Adopt a family of skills

Magpie's skills ship in **families**. You don't adopt all of them — you pick the ones that match a problem you actually have today. Each family page explains what it does, which skills it includes, and how to turn it on.

Most families work on **any** project, inside or outside the Apache Software
Foundation. The ones marked **🪶 ASF-specific** encode Foundation processes —
the release lifecycle and the contributor-to-committer path — and assume an ASF
adopter profile by default; a non-ASF project can still adopt them through the
adapter/config layer, but they carry ASF assumptions the generic families do not.

| If you're dealing with… | Adopt the family | Scope |
|---|---|---|
| Setting up agents safely — sandbox, clean environment, privacy routing | [Setup](/docs/setup/readme) | Any project |
| Security reports that need careful, audited handling | [Security reports](/docs/security/readme) | Any project |
| A pull-request queue that's out of control | [Pull requests](/docs/pr-management/readme) | Any project |
| Catching implementation-detail nits before you open a PR | [Local code review](/docs/pairing/readme) | Any project |
| An issue backlog full of duplicates and stale reports | [Issues](/docs/issue-management/readme) | Any project |
| Repo hygiene slipping — CI runners, dependencies, licenses, flaky tests | [Repository health](/docs/repo-health/readme) | Any project |
| Releases that are a manual, error-prone slog | [Releases](/docs/release-management/readme) | 🪶 ASF-specific |
| New contributors getting stuck and drifting away | [Mentoring](/docs/mentoring/readme) | Any project |
| Growing contributors into committers | [Committer readiness and onboarding](/docs/contributor-growth/readme) | 🪶 ASF-specific |
| Building or maintaining your own skills | [Skill tools](/docs/utilities/readme) | Any project |

Start with [`setup`](/docs/setup/readme) regardless — it is the prerequisite every adopter installs first — then add the families above as you need them.

---

## Who is this for?

### Anyone who wants agent help on a repo

You work on a project with an issue tracker and/or PR queue, and you want agent assistance with the mechanical parts. You do not need the project's permission, and nothing gets committed.

→ Start with the [quick start](/docs/quick-start) — install into your agent in two commands — then [individual use](/docs/setup/individual-use). If a marketplace is not an option, [other installation methods](/docs/quick-start/other-install-methods) cover the pinned snapshot install.

### Maintainers adopting Magpie for their project

You want the repo to recommend a sensible set of families to every contributor, and the repo's own conventions encoded where the skills will read them.

→ [Team adoption](/docs/setup/team-adoption) — what a repo commits, how to decide it, and how to keep it current. Adoption is a recommendation to your contributors, not a requirement on them.

### Security team members

You handle CVE reports and want agent help with the 16-step lifecycle — import, triage, fix, allocate, publish.

→ Start with [security workflow overview](/docs/security/readme), then [how the security team works](/docs/security/how-the-security-team-works).

### Contributors to the Magpie framework itself

You want to improve the skills, add tools, or fix bugs in the framework.

→ Start with [CONTRIBUTING.md](https://github.com/apache/magpie/blob/v0-9-test/CONTRIBUTING.md) and the [spec-driven development](/docs/spec-driven-development) loop.

### People evaluating whether to adopt

You want to understand the trust model, cost, and governance commitments before deciding.

→ Read [MISSION.md](https://github.com/apache/magpie/blob/v0-9-test/MISSION.md) (the why), [PRINCIPLES.md](https://github.com/apache/magpie/blob/v0-9-test/PRINCIPLES.md) (the rules), and [mode economics](/docs/mode-economics) (what it costs in tokens).

### People who are concerned for security and privacy when using their agents

You would like to use agentic AI but you are concerned about security and privacy - when LLMs / Agent
might get access to your credentials and poison your workstation, or have access to private information
from mailing lists, slack etc.

→ When you setup Magpie, it will setup your workstation with security guardrail layers that will run your agents in containerized sandbox, and it will setup privacy gateways for the tools your agentic setup will use. Read more details in [Secure agent setup RFC](/docs/rfcs/rfc-ai-0002) and [Privacy-aware LLM routing for foundation private information](/docs/rfcs/rfc-ai-0003).

---

## Key concepts in 60 seconds

- **Skill** — A markdown file describing one workflow (e.g., "triage a PR"). The agent reads it and follows the steps.
- **Mode** — A risk level (Agentic Triage → Agentic Mentoring → Agentic Drafting → Agentic Pairing → Agentic Autonomous). Projects opt in per-mode.
- **Adopter config** — Your project-specific settings (mailing lists, label schemes, canned responses) in a `<project-config>/` directory.
- **Sandbox** — The agent runs in a locked-down environment. It can't read your credentials, can't access the network freely, and can't push code.
- **Human-in-the-loop** — Every action visible to others requires explicit maintainer confirmation. Even in Agentic Autonomous, a maintainer must confirm every merge.

---

## Where to go next

| I want to… | Read… |
|---|---|
| Understand the full vision | [MISSION.md](https://github.com/apache/magpie/blob/v0-9-test/MISSION.md) |
| Understand how it stays vendor-neutral | [vendor-neutrality.md](/docs/vendor-neutrality) |
| Find or author a backend adapter | [adapters/](/docs/adapters/readme) |
| Pull a skill/family from a trusted external source | [skill-sources/README.md](/docs/skill-sources/readme) |
| Extend Magpie (project / org / individual) | [extending.md](/docs/extending) |
| Know when to use a Claude Code mod in a plugin | [when-to-use-mods.md](/docs/when-to-use-mods) |
| See what skills exist today | [modes.md](/docs/modes) |
| Install it right now | [quick-start.md](/docs/quick-start) |
| Check what a skill needs before it runs | [quick-start/prerequisites.md](/docs/quick-start/prerequisites) |
| Install in my project | [README → Install](https://github.com/apache/magpie/blob/v0-9-test/README.md#install) |
| Set up the secure agent sandbox | [setup/](/docs/setup/readme) |
| Understand the security workflow | [security/](/docs/security/readme) |
| Know what it costs to run | [mode-economics.md](/docs/mode-economics) |
| Read the design behind a change in flight | [designs/](/docs/designs/readme) |
| Understand the privacy model | [rfcs/RFC-AI-0003.md](/docs/rfcs/rfc-ai-0003) |
| Read the RFCs behind the design | [rfcs/](/docs/rfcs/readme) |
| Contribute to the framework | [CONTRIBUTING.md](https://github.com/apache/magpie/blob/v0-9-test/CONTRIBUTING.md) |
| Learn to build and extend skills | [education/](/docs/education/readme) |
