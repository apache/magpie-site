# Designs

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/designs/readme/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/designs/README.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

Design documents for changes that are in flight or recently landed. Each one
records what was decided and, more usefully, what was rejected and why — the
alternatives section is the part that saves the next person the argument.

A design here is not a promise that the work shipped as described. Each
carries a status line; read that first, and take seriously any section naming
what was designed and deliberately not built.

| Design | Status |
|---|---|
| [Install, adopt, upgrade](/docs/designs/2026-09-13-install-adopt-upgrade) | Built, bar two items it names |
| [Body-owned configuration layers](/docs/designs/2026-09-17-body-owned-config-layers) | Proposed — depends on the Incubator PMC and ComDev |
| [Reproducible releases](/docs/designs/2026-09-20-reproducible-releases) | Built (apache/magpie#1296); the ASF automated-signing path and the ATR SWHID comparison await first use |
| [Reconciliation tracking for marketplace installs](/docs/designs/2026-09-21-marketplace-reconciliation-tracking) | Built, bar seven items it names |
| [Adversarial review by other models, before every PR](/docs/designs/2026-09-23-adversarial-review) | Built (apache/magpie#1368 and the PRs stacked on it) |
| [Security tracker backends: GitHub, local files, private Jira](/docs/designs/2026-10-15-security-tracker-backends) | Built; evals and pilots outstanding |
| [One state summary instead of many nudges in a bulk sync](/docs/designs/2026-11-26-issue-sync-bulk-summary-email) | Built; a model-graded eval for the new report field outstanding |
| [Batches of private-tracker writes — one confirmation per batch](/docs/designs/2026-11-26-vetted-ops-batch-tracker-writes) | Built; adoption by the remaining tracker-writing skills and the setup skills outstanding |
| [A protected uv cache for vetted operations](/docs/designs/2026-12-08-vetted-ops-uv-cache) | Partially built: launcher and cache ship; call-site migration outstanding (#2176) |
| [Repository hardening in the repo-health family](/docs/designs/2026-12-12-repo-hardening) | Proposed; tasks tracked in [apache/magpie#2885](https://github.com/apache/magpie/issues/2885) |
| [OpenSandbox as the whole-agent boundary for 1.0](/docs/designs/2026-12-08-opensandbox-integration) | Proposed; phase 1 launch-shape docs landed, tracks #2551 |
| [Release branches, review rules and a versioned site](/docs/designs/2026-12-14-release-branches-and-versioned-site) | Proposed, for discussion on `dev@` |
| [Cloud audit wiring: the hardening audit runs the cloud checks](/docs/designs/2026-12-23-cloud-audit-wiring) | Built |
| [Trusted publishing from a signed tag, in repository hardening](/docs/designs/2026-12-20-trusted-publishing-hardening) | Proposed; tasks tracked as sub-issues of [apache/magpie#2885](https://github.com/apache/magpie/issues/2885) |

One document per subject, describing the result rather than the phases it was
built in.
Plans are never committed.
The task list for building a design goes in a GitHub tracking issue, one sub-issue per task,
and the design links to that issue.
A reader arriving later wants the decision and the rejected alternative, not the task list that
got there, and the issue keeps the task list.

These sit outside [`tools/spec-loop/specs/`](https://github.com/apache/magpie/tree/v0-9-test/tools/spec-loop/specs),
which is the durable record of what the framework guarantees. A design argues
for a change; a spec states what the shipped system does. When the two
disagree, the spec is right.
