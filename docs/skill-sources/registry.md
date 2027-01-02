# Skill-source registry

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/skill-sources/registry/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/skill-sources/registry.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

A **discovery** index of the external [skill sources](/docs/skill-sources/readme) Magpie
knows about — repositories other than `apache/magpie` that ship
Magpie-shaped skills. It is the skills counterpart to the
[adapter registry](/docs/adapters/registry).

> **Discovery, then adopter-vouched install.** Listing a source here is
> **editorial only** — it makes no guarantee about the source and triggers
> no install. Per [`PRINCIPLES.md` §14](https://github.com/apache/magpie/blob/v0-9-test/PRINCIPLES.md#14-one-easy-install-that-upgrades-and-reconciles-never-vendored-copies),
> a source is installed only after the *adopter* trusts it explicitly by
> committing its pin to `<project-config>/skill-sources.md`. An entry here
> is a pointer for humans to evaluate, not a supply-chain hook. See
> [`README.md`](/docs/skill-sources/readme) for the trust model and the descriptor format.

## Org-curated sources

Sources an organization vouches for, declared in
`organizations/<org>/skill-sources.md` and inherited by projects that set
`organization: <org>`. Curation is still not installation — the adopter
opts each one in.

An org file may also carry a *catalogue* of everything a source ships, pinned or not,
between `<!-- BEGIN SKILL-SOURCE CATALOGUE: <id> -->` markers.
The [`skill-source-drift`](https://github.com/apache/magpie/blob/v0-9-test/.github/workflows/skill-source-drift.yml) workflow
checks every catalogue and pin against its source each week
and opens an issue when they disagree, so a new or retagged skill upstream does not go unnoticed.

| Organization | Curated sources | File |
|---|---|---|
| Apache Software Foundation | `apache-incubator-releasecheck`: [`apache/incubator`](https://github.com/apache/incubator) — pinned: `releasecheck`; also catalogued: the IPMC, mentor and podling skills in `tools/skills/` (graduation, retirement, report review, release-vote review, maturity model, …), with how each installs today ([catalogue](https://github.com/apache/magpie/blob/v0-9-test/organizations/ASF/skill-sources.md#what-the-incubator-ships)) | [`organizations/ASF/skill-sources.md`](https://github.com/apache/magpie/blob/v0-9-test/organizations/ASF/skill-sources.md) |
| Independent (no formal governing body) | *(none listed yet)* | [`organizations/independent/skill-sources.md`](https://github.com/apache/magpie/blob/v0-9-test/organizations/independent/skill-sources.md) |

## Community / external sources

Sources maintained **outside** any in-tree organization curation — kept in
their authors' own repos and linked here for discovery. An adopter wires
one in by writing a full descriptor into their
`<project-config>/skill-sources.md` (see the trust model above); the
framework never fetches them unprompted.

| Source id | Owning org | Maintainer | Repository | Notes |
|---|---|---|---|---|
| *(none listed yet)* | | | | Open a PR to add a row — see below. |

### Adding a source to this index

Open a PR against `apache/magpie` that adds one row with: the source id,
the owning organization (a directory under `organizations/`), the
maintainer, a link to the source repository, and a one-line note. If the
source belongs to an in-tree organization, add its descriptor to that
org's `skill-sources.md` and reference it from the *Org-curated* table
instead. Listing here is **editorial discovery only** — it makes no
guarantee and triggers no install.

## See also

- [`README.md`](/docs/skill-sources/readme) — the trust model, descriptor, and pointer-file formats.
- [`RFC-AI-0006`](/docs/rfcs/rfc-ai-0006) — design and threat model.
- [`docs/adapters/registry.md`](/docs/adapters/registry) — the sibling discovery index for tool adapters and organizations.
- [`docs/extending.md`](/docs/extending) — the full extension model.
