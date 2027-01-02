# Specs

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/specs/readme/

Source: https://github.com/apache/magpie/blob/v0-9-test/tools/spec-loop/specs/README.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

Each file here describes **one functional area of the product** — what it
does, where it lives in the code, the contract it must honour, and its
known gaps. They are modelled on the way a game's specs describe its
battle, magic, and inventory systems: a faithful description of the
intended behaviour that the build loop reconciles the code against.

Filenames are **topics, not ordered identifiers** — there are no number
prefixes, because numbering implies a priority the specs don't have.
Priority lives in [`../IMPLEMENTATION_PLAN.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/spec-loop/IMPLEMENTATION_PLAN.md).

## Separate from the RFCs

These specs are **not** RFCs. The RFCs in
[`../../../docs/rfcs/`](https://github.com/apache/magpie/tree/v0-9-test/docs/rfcs) are the normative governance
layer ("the constitution"); the loop **respects** them as constraints but
never reads or edits them. Specs are the *functional description of the
actual codebase*. A spec may cite a principle as a constraint; it never
restates one and never lives in `docs/rfcs/`.

## The specs

Start with [`overview.md`](/docs/specs/overview), then:

- Modes: [`triage-mode.md`](/docs/specs/triage-mode),
  [`mentoring-mode.md`](/docs/specs/mentoring-mode),
  [`drafting-mode.md`](/docs/specs/drafting-mode),
  [`pairing-mode.md`](/docs/specs/pairing-mode).
- Cross-cutting: [`security-issue-lifecycle.md`](/docs/specs/security-issue-lifecycle),
  [`release-management-lifecycle.md`](/docs/specs/release-management-lifecycle),
  [`release-management-skills.md`](/docs/specs/release-management-skills),
  [`privacy-llm-gate.md`](/docs/specs/privacy-llm-gate),
  [`agent-isolation-sandbox.md`](/docs/specs/agent-isolation-sandbox),
  [`cve-tooling.md`](/docs/specs/cve-tooling),
  [`adoption-and-setup.md`](/docs/specs/adoption-and-setup),
  [`adapters.md`](/docs/specs/adapters),
  [`project-agnosticism.md`](/docs/specs/project-agnosticism),
  [`meta-and-quality-tooling.md`](/docs/specs/meta-and-quality-tooling),
  [`spec-loop-runner.md`](/docs/specs/spec-loop-runner),
  [`security-reporting.md`](/docs/specs/security-reporting),
  [`reviewer-routing.md`](/docs/specs/reviewer-routing),
  [`skill-reconciler.md`](/docs/specs/skill-reconciler),
  [`security-model-preparation.md`](/docs/specs/security-model-preparation),
  [`marketplace-distribution.md`](/docs/specs/marketplace-distribution),
  [`organization-adapters.md`](/docs/specs/organization-adapters),
  [`issue-management-family.md`](/docs/specs/issue-management-family),
  [`pr-management-family.md`](/docs/specs/pr-management-family),
  [`repo-health-family.md`](/docs/specs/repo-health-family),
  [`repo-hardening.md`](/docs/specs/repo-hardening),
  [`contributor-growth.md`](/docs/specs/contributor-growth),
  [`contributor-offboarding.md`](/docs/specs/contributor-offboarding),
  [`good-first-issue-sweep.md`](/docs/specs/good-first-issue-sweep),
  [`codex-runtime.md`](/docs/specs/codex-runtime),
  [`copilot-runtime.md`](/docs/specs/copilot-runtime),
  [`maintainer-education.md`](/docs/specs/maintainer-education),
  [`spec-gap-staleness.md`](/docs/specs/spec-gap-staleness),
  [`batch-write-lock.md`](/docs/specs/batch-write-lock),
  [`batch-failure-budget.md`](/docs/specs/batch-failure-budget),
  [`vetted-command-surface.md`](/docs/specs/vetted-command-surface),
  [`adversarial-review.md`](/docs/specs/adversarial-review),
  [`sandbox-diagnostics.md`](/docs/specs/sandbox-diagnostics),
  [`container-gateway.md`](/docs/specs/container-gateway),
  [`sbom-pipeline.md`](/docs/specs/sbom-pipeline),
  [`utilities-family.md`](/docs/specs/utilities-family).

## Family specs

Every skill family (`plugins/magpie-<family>/` with skills) has a family spec,
and every spec lives here, never under `docs/<family>/`.
A family spec's **Where it lives** names the family's plugin directory and its `docs/<family>/` pages;
`spec-scope` also maps each skill's eval suite to the skill's plugin directory.
That is what lets the loop's update beat refresh the spec when anything in the family changes.
The `spec-family-coverage` prek hook fails when a family has no such spec.

| Family | Spec |
|---|---|
| setup | [`adoption-and-setup.md`](/docs/specs/adoption-and-setup) |
| security | [`security-issue-lifecycle.md`](/docs/specs/security-issue-lifecycle) |
| pr-management | [`pr-management-family.md`](/docs/specs/pr-management-family) |
| issue | [`issue-management-family.md`](/docs/specs/issue-management-family) |
| repo-health | [`repo-health-family.md`](/docs/specs/repo-health-family) |
| release-management | [`release-management-lifecycle.md`](/docs/specs/release-management-lifecycle), with the per-skill contracts in [`release-management-skills.md`](/docs/specs/release-management-skills) |
| mentoring | [`mentoring-mode.md`](/docs/specs/mentoring-mode) |
| contributor-growth | [`contributor-growth.md`](/docs/specs/contributor-growth) |
| pairing | [`pairing-mode.md`](/docs/specs/pairing-mode) |
| utilities | [`utilities-family.md`](/docs/specs/utilities-family) |

(Agentic Autonomous, the fifth MISSION mode, is deliberately off and has no
spec — see the note in [`overview.md`](/docs/specs/overview).)

## Spec format

Frontmatter:

```yaml
---
title: <functional area>
status: experimental   # stable | experimental | proposed | off
kind: feature          # feature | fix | docs | chore
mode: Triage           # Triage | Mentoring | Drafting | Pairing | infra
source: <MISSION.md clause / code paths this area is grounded in>
acceptance:
  - <verifiable criterion>
  - >-
    <a criterion holding ": " or " #", folded so YAML reads it as text>
---
```

The front matter is YAML, and the site and other readers parse it as such.
An acceptance item that holds `: ` or ` #`, or starts with a YAML indicator such as a backtick, is written as a folded block scalar (`- >-`) or quoted; `spec-validate` reports a plain one.

Body sections: **What it does**, **Where it lives**, **Behaviour &
contract**, **Out of scope**, **Acceptance criteria**, **Validation**,
and (optional) **Known gaps** — the gaps are what the loop's plan pass
turns into work items.

Status mirrors [`docs/modes.md`](/docs/modes): `stable`,
`experimental`, `proposed` (designed in MISSION, no code yet), `off`
(deliberately not built).

## Adding a spec

1. Name the file for its topic (no number prefix).
2. Fill in the frontmatter and the body sections above.
3. Keep **Acceptance criteria** and **Validation** objective — they are
   the loop's backpressure.
