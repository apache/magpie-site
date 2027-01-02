# Adapter registry

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/adapters/registry/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/adapters/registry.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

A **discovery** index of the [tool adapters](/docs/vendor-neutrality#tool-adapters)
and [organizations](https://github.com/apache/magpie/blob/v0-9-test/organizations/README.md) Magpie knows about —
the ones that ship in-tree, the open extension points, and links to
**community-maintained adapters defined elsewhere**.

> **Discovery, never installation.** Per
> [`PRINCIPLES.md` §14](https://github.com/apache/magpie/blob/v0-9-test/PRINCIPLES.md#14-one-easy-install-that-upgrades-and-reconciles-never-vendored-copies),
> this page is an index, not a package manager. Nothing here is
> auto-fetched. To use an adapter you wire it in deliberately — point
> your `<project-config>/project.md` (or `organizations/<org>/`) at it,
> exactly as you would a built-in one. An external link is a pointer for
> humans to evaluate, not a supply-chain hook.
>
> This applies to the *adapter/organization* index on this page. Skills
> are different: §14 permits **installing** a skill or skill-family from a
> **trusted** external source — pinned, verified, and adopter-vouched.
> That mechanism and its own discovery index live under
> [`docs/skill-sources/`](/docs/skill-sources/readme).

To author a new adapter, see [`authoring.md`](/docs/adapters/authoring).

## In-tree tool adapters

Each capability contract under `tools/<contract>/` enumerates the
adapters that fulfil it. Shipping = a working adapter in the tree;
extension point = a documented, labelled slot with a tracking issue.

| Capability contract | Shipping adapter(s) | Extension points (tracked) |
|---|---|---|
| [`tools/cve-tool`](https://github.com/apache/magpie/tree/v0-9-test/tools/cve-tool) | [`cve-tool-vulnogram`](https://github.com/apache/magpie/tree/v0-9-test/tools/cve-tool-vulnogram) (ASF) | MITRE form, CVE.org direct, GHSA |
| [`tools/mail-archive`](https://github.com/apache/magpie/tree/v0-9-test/tools/mail-archive) | [`ponymail`](https://github.com/apache/magpie/tree/v0-9-test/tools/ponymail) (ASF), [`gmail`](https://github.com/apache/magpie/tree/v0-9-test/tools/gmail), [`sourcehut`](https://github.com/apache/magpie/tree/v0-9-test/tools/sourcehut), [`github-discussions`](https://github.com/apache/magpie/tree/v0-9-test/tools/mail-archive-github-discussions) (all five verbs), [`discourse`](https://github.com/apache/magpie/tree/v0-9-test/tools/discourse) `partial` topic reads, category activity lists and full-text search (not a complete/selectable backend) | Hyperkitty, remaining Discourse coverage [#307](https://github.com/apache/magpie/issues/307), Google Groups |
| [`tools/mail-source`](https://github.com/apache/magpie/tree/v0-9-test/tools/mail-source) | mbox, IMAP, [`mailman3`](https://github.com/apache/magpie/tree/v0-9-test/tools/mail-source/mailman3), [`gmail`](https://github.com/apache/magpie/tree/v0-9-test/tools/gmail), [`maildir`](https://github.com/apache/magpie/tree/v0-9-test/tools/maildir), [`ponymail`](https://github.com/apache/magpie/tree/v0-9-test/tools/ponymail) (ASF) | — |
| [`tools/forwarder-relay`](https://github.com/apache/magpie/tree/v0-9-test/tools/forwarder-relay) | ASF-security ([`tools/gmail/asf-relay.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/gmail/asf-relay.md)) | huntr.com, HackerOne, GHSA relay |
| [`tools/security-model`](https://github.com/apache/magpie/tree/v0-9-test/tools/security-model) | [`security-model-built-in`](https://github.com/apache/magpie/tree/v0-9-test/tools/security-model-built-in) (rubric by URL), [`security-model-alpha-omega`](https://github.com/apache/magpie/tree/v0-9-test/tools/security-model-alpha-omega) | Threagile (partial, pending its 1.0.0); pytm and OWASP Threat Dragon as `export` targets |
| [`tools/scan-format`](https://github.com/apache/magpie/tree/v0-9-test/tools/scan-format) | ASVS | other scanner formats |
| [`tools/report-store`](https://github.com/apache/magpie/tree/v0-9-test/tools/report-store) | local file, GitHub wiki ([`vetted-ops`](https://github.com/apache/magpie/tree/v0-9-test/tools/vetted-ops)), secret gist | other private stores |
| [`tools/vcs`](https://github.com/apache/magpie/tree/v0-9-test/tools/vcs) | Git, Mercurial, Fossil, Subversion | Jujutsu [\#603](https://github.com/apache/magpie/issues/603), Perforce [\#605](https://github.com/apache/magpie/issues/605) |
| Forge / tracker | [`github`](https://github.com/apache/magpie/tree/v0-9-test/tools/github), [`forgejo`](https://github.com/apache/magpie/tree/v0-9-test/tools/forgejo) `partial` foundation, [`jira`](https://github.com/apache/magpie/tree/v0-9-test/tools/jira), [`bitbucket`](https://github.com/apache/magpie/tree/v0-9-test/tools/bitbucket) `partial` foundation, [`sourcehut`](https://github.com/apache/magpie/tree/v0-9-test/tools/sourcehut), [`fossil`](https://github.com/apache/magpie/tree/v0-9-test/tools/fossil), [`gitlab`](https://github.com/apache/magpie/tree/v0-9-test/tools/gitlab) `partial` foundation | Forgejo/Gitea [\#310](https://github.com/apache/magpie/issues/310), Pagure [\#312](https://github.com/apache/magpie/issues/312), deeper Bitbucket/Jira coverage [\#606](https://github.com/apache/magpie/issues/606), GitLab [\#305](https://github.com/apache/magpie/issues/305), Bugzilla [\#302](https://github.com/apache/magpie/issues/302) |
| [`tools/chat`](https://github.com/apache/magpie/tree/v0-9-test/tools/chat) | [`chat-slack`](https://github.com/apache/magpie/tree/v0-9-test/tools/chat-slack), [`chat-discord`](https://github.com/apache/magpie/tree/v0-9-test/tools/chat-discord) | Matrix [\#309](https://github.com/apache/magpie/issues/309), Zulip [\#308](https://github.com/apache/magpie/issues/308) |
| Agent harness | All harnesses use the [vetted-operations contract](/docs/adapters/harnesses/vetted-operations) for forge, tracker, workflow, and publication actions. Claude Code, [Codex](/docs/adapters/harnesses/codex) `experimental` ([#313](https://github.com/apache/magpie/issues/313)), [Antigravity](/docs/adapters/harnesses/antigravity) `experimental` ([#314](https://github.com/apache/magpie/issues/314)), [Local LLM (Ollama / llama.cpp / vLLM)](/docs/adapters/harnesses/local-llm) ([#315](https://github.com/apache/magpie/issues/315)), [Cursor](/docs/adapters/harnesses/cursor) ([#316](https://github.com/apache/magpie/issues/316)), [Goose](/docs/adapters/harnesses/goose) `experimental` ([#319](https://github.com/apache/magpie/issues/319)), [Aider](/docs/adapters/harnesses/aider) `guide only` ([#317](https://github.com/apache/magpie/issues/317)), [GitHub Copilot](/docs/adapters/harnesses/copilot) `guide only` ([#318](https://github.com/apache/magpie/issues/318)), [JetBrains Junie](/docs/adapters/harnesses/junie) `action guard` ([#321](https://github.com/apache/magpie/issues/321)), [Grok](/docs/adapters/harnesses/grok) `reviewer backend + action guard + spec-loop` ([#1416](https://github.com/apache/magpie/issues/1416)), [Pi](/docs/adapters/harnesses/pi) `experimental`, [Freehand](/docs/adapters/harnesses/freehand) `action guard + spec-loop` ([#3004](https://github.com/apache/magpie/issues/3004)) | Amazon Q [#320](https://github.com/apache/magpie/issues/320)–OpenHands [#322](https://github.com/apache/magpie/issues/322) |
| Security cross-ref | [`tools/osv`](https://github.com/apache/magpie/tree/v0-9-test/tools/osv) | — |
| [`tools/typed-decision`](https://github.com/apache/magpie/tree/v0-9-test/tools/typed-decision) | TypeSafe Jev API, in-tree local provider (Ollama / llama.cpp / vLLM) ([#1431](https://github.com/apache/magpie/issues/1431)) | — |
| [`tools/people`](https://github.com/apache/magpie/tree/v0-9-test/tools/people) | [`github`](https://github.com/apache/magpie/tree/v0-9-test/tools/github), [`jira`](https://github.com/apache/magpie/tree/v0-9-test/tools/jira) (profile lookup) | GitLab, Forgejo, Bitbucket |
| [`tools/tracker`](https://github.com/apache/magpie/tree/v0-9-test/tools/tracker) (activity queries) | [`github`](https://github.com/apache/magpie/tree/v0-9-test/tools/github), [`jira`](https://github.com/apache/magpie/tree/v0-9-test/tools/jira) | GitLab, Forgejo, Bitbucket |

## In-tree organizations

| Organization | Directory |
|---|---|
| Apache Software Foundation | [`organizations/ASF/`](https://github.com/apache/magpie/tree/v0-9-test/organizations/ASF) |
| Independent (no formal governing body) | [`organizations/independent/`](https://github.com/apache/magpie/tree/v0-9-test/organizations/independent) |

## Community / external adapters

Adapters maintained **outside** this repository — kept in their authors'
own repos and linked here for discovery. An adopter wires one in by
pointing their config at it (see the discovery-not-installation note
above); the framework never fetches them.

| Adapter | Capability / org | Maintainer | Link | Notes |
|---|---|---|---|---|
| *(none listed yet)* | | | | Open a PR to add a row — see below. |

### Adding an external adapter to this index

Open a PR against `apache/magpie` that adds one row to the table above
with: the adapter name, the capability contract (or organization) it
implements, the maintainer, a link to its repository, and a one-line
note. Listing here is **editorial discovery only** — it makes no
guarantee about the adapter and triggers no install. Adapters you would
rather contribute into the tree itself follow [`authoring.md`](/docs/adapters/authoring)
instead.

## See also

- [`docs/extending.md`](/docs/extending) — the full extension model (what / where / who).
- [`docs/vendor-neutrality.md`](/docs/vendor-neutrality) — how tool adapters and organizations deliver neutrality.
- [`authoring.md`](/docs/adapters/authoring) — authoring your own adapter.
- [`organizations/README.md`](https://github.com/apache/magpie/blob/v0-9-test/organizations/README.md) — the organization entity.
