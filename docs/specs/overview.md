# Product overview

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/specs/overview/

Source: https://github.com/apache/magpie/blob/v0-9-test/tools/spec-loop/specs/overview.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

Apache Magpie is a **project-agnostic
framework for agent-assisted repository maintainership and development**.
It is not an application with a `src/` tree — it is a substrate plus a
catalogue of agent-readable **skills** (Markdown + YAML) and deterministic
**tools** (`uv`/Python). The specs in this directory describe that
functionality so the build loop can keep the code in sync with the
intended behaviour.

These specs are **unordered** — the filename is a topic, not a priority.
What to build next comes from [`../IMPLEMENTATION_PLAN.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/spec-loop/IMPLEMENTATION_PLAN.md),
not from any numbering.

## Substrate

Issue/PR ingestion, GitHub write-back, mail threading, audit logging, and
pluggable adapters for the systems a project already uses (Gmail,
PonyMail, Jira, GitHub, Vulnogram). Per-project configuration declares
which modes are on, eligible change classes, reviewers, and where reports
come from.

## The modes (MISSION taxonomy)

Each mode is an independently toggleable set of skills. Maturity mirrors
[`docs/modes.md`](/docs/modes):

| Mode | Spec | Maturity |
|---|---|---|
| Agentic Triage | [triage-mode.md](/docs/specs/triage-mode) | stable (security) / experimental (PR, issue, contributor-nomination) |
| Agentic Mentoring | [mentoring-mode.md](/docs/specs/mentoring-mode) | experimental (7 skills) |
| Agentic Drafting | [drafting-mode.md](/docs/specs/drafting-mode) | stable (security) / experimental (issue, audit-finding-fix, release-announce-draft) |
| Agentic Pairing | [pairing-mode.md](/docs/specs/pairing-mode) | experimental (3 skills) |

> **Agentic Autonomous** is the fifth MISSION mode but is deliberately **off** by
> sequencing policy; even when on, it only analyses and proposes, and every
> merge is confirmed by a maintainer (possibly in a batch) — it has no
> implementation and nothing to build, so it is documented as a boundary
> in [`docs/modes.md`](/docs/modes), not as a spec here.

## Cross-cutting functionality

| Area | Spec |
|---|---|
| Security-issue lifecycle (the load-bearing use case) | [security-issue-lifecycle.md](/docs/specs/security-issue-lifecycle) |
| Release-management lifecycle (experimental — all 10 skills shipped) | [release-management-lifecycle.md](/docs/specs/release-management-lifecycle) |
| Release-management skill contracts (boundaries, per-skill scope, adopter keys) | [release-management-skills.md](/docs/specs/release-management-skills) |
| Privacy-LLM gate + PII redaction | [privacy-llm-gate.md](/docs/specs/privacy-llm-gate) |
| Agent isolation / layered sandbox | [agent-isolation-sandbox.md](/docs/specs/agent-isolation-sandbox) |
| Sandbox diagnostics — catalog, hint hook, doctor, verify | [sandbox-diagnostics.md](/docs/specs/sandbox-diagnostics) |
| Container gateway — podman / docker inside the sandbox | [container-gateway.md](/docs/specs/container-gateway) |
| SBOM pipeline — one CycloneDX SBOM per artifact (proposed) | [sbom-pipeline.md](/docs/specs/sbom-pipeline) |
| CVE tooling | [cve-tooling.md](/docs/specs/cve-tooling) |
| Security reporting & dashboards | [security-reporting.md](/docs/specs/security-reporting) |
| Adoption & setup | [adoption-and-setup.md](/docs/specs/adoption-and-setup) |
| Adapters (Gmail / maildir / PonyMail / Jira / GitHub / SourceHut / VCS / change-request / mail-source / asf-svn / forwarder-relay / mail-archive / mail-patch / jira-patch / github-body-field / github-rollup) | [adapters.md](/docs/specs/adapters) |
| Project-agnosticism (de-ASF coupling) | [project-agnosticism.md](/docs/specs/project-agnosticism) |
| Meta & quality tooling | [meta-and-quality-tooling.md](/docs/specs/meta-and-quality-tooling) |
| Utilities family (framework meta-skills) | [utilities-family.md](/docs/specs/utilities-family) |
| Spec-loop runner (plan/build/update/consolidate + headless harnesses) | [spec-loop-runner.md](/docs/specs/spec-loop-runner) |
| Reviewer routing (experimental, Agentic Triage) | [reviewer-routing.md](/docs/specs/reviewer-routing) |
| Cross-project skill reconciler (experimental, infra) | [skill-reconciler.md](/docs/specs/skill-reconciler) |
| Maintainer-education stream (experimental — release-blocking per PRINCIPLE 19) | [maintainer-education.md](/docs/specs/maintainer-education) |
| Security-model preparation (produce / verify / update the project's own model) | [security-model-preparation.md](/docs/specs/security-model-preparation) |
| Marketplace distribution (plugin manifests, per-family plugins, versioning) | [marketplace-distribution.md](/docs/specs/marketplace-distribution) |
| Organizations (governance + backend defaults grouped per org) | [organization-adapters.md](/docs/specs/organization-adapters) |
| Issue-management family | [issue-management-family.md](/docs/specs/issue-management-family) |
| PR-management family | [pr-management-family.md](/docs/specs/pr-management-family) |
| Repo-health audits | [repo-health-family.md](/docs/specs/repo-health-family) |
| Repository hardening (proposed) | [repo-hardening.md](/docs/specs/repo-hardening) |
| Contributor-growth family | [contributor-growth.md](/docs/specs/contributor-growth) |
| Emeritus transitions and contributor offboarding (proposed) | [contributor-offboarding.md](/docs/specs/contributor-offboarding) |
| Good-first-issue backlog sweep | [good-first-issue-sweep.md](/docs/specs/good-first-issue-sweep) |
| Codex first-class skill runtime | [codex-runtime.md](/docs/specs/codex-runtime) |
| GitHub Copilot skill runtime | [copilot-runtime.md](/docs/specs/copilot-runtime) |
| Spec-gap staleness verification (experimental) | [spec-gap-staleness.md](/docs/specs/spec-gap-staleness) |
| Per-skill write lock for batch skills | [batch-write-lock.md](/docs/specs/batch-write-lock) |
| Per-item failure budget + harness-outage exclusion for batch skills (experimental — step 1 shipped) | [batch-failure-budget.md](/docs/specs/batch-failure-budget) |
| Vetted command surface (fixed-shape forge ops) | [vetted-command-surface.md](/docs/specs/vetted-command-surface) |
| Adversarial review by other models (experimental — tool and plugin shipped, consumers not yet wired) | [adversarial-review.md](/docs/specs/adversarial-review) |

## The non-negotiables every area inherits

- **Human-in-the-loop on every state change.** Outputs are proposals;
  the human confirms. (`docs/rfcs/` holds the normative statement; this
  spec system respects it as a constraint and never edits it.)
- **Drafts, never sends; the human presses the button** — no skill calls
  `git push` / `gh pr create` on autopilot.
- **Secure sandbox by default**, vendor neutrality, privacy by design.

## How these specs are built

The build loop (see [`../README.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/spec-loop/README.md)) compares each spec
against the code and turns the gaps into work items in the plan — one
work item, one branch, one PR.
