# `tools/ghsa/`

Rendered page: https://magpie-dev.staged.apache.org/docs/tools/ghsa/readme/

Source: https://github.com/apache/magpie/blob/main/docs/tools/ghsa/readme.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

**Capability:** contract:security-cross-ref

**Kind:** implementation

**Vendor:** GitHub

GitHub Advisory Database client for published vulnerability records, GHSA and CVE aliases, and affected package versions.
Package reads require a final `advisory_type` argument.
Check a package with separate `reviewed` and `malware` requests.
See [`tool.md`](https://github.com/apache/magpie/blob/main/tools/ghsa/tool.md) for lookup recipes, coverage, and confidentiality rules.

## Prerequisites

- **Runtime:** Python 3.14+ via `uv` through the [vetted-ops dispatcher](https://github.com/apache/magpie/tree/main/tools/vetted-ops).
- **CLIs:** `gh`, `vetted-op-read` (from vetted-ops), and `jq` for the examples.
- **Credentials / auth:** The user's GitHub.com login in `gh`.
- **Network:** `api.github.com` via `gh api`.

## Configuration

Select this backend with `security_cross_ref.tool: ghsa` in `<project-config>/project.md`.
Set the default ecosystem with `security_cross_ref.ecosystem`.
See the [project template](https://github.com/apache/magpie/blob/main/plugins/magpie-setup/templates/project.md#security-cross-reference) and the [supported ecosystems](https://github.com/apache/magpie/blob/main/tools/ghsa/tool.md#per-project-configuration).
