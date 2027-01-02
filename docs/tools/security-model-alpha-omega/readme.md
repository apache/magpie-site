# `tools/security-model-alpha-omega/`

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/tools/security-model-alpha-omega/readme/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/tools/security-model-alpha-omega/readme.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

**Capability:** contract:security-model

**Kind:** implementation

**Vendor:** Alpha-Omega

An implementation of the [`tools/security-model/`](https://github.com/apache/magpie/tree/v0-9-test/tools/security-model) contract backed by the [Alpha-Omega threat-model plugin](https://github.com/alpha-omega-security/threat-model), selected by `security_model.implementation: alpha-omega`.
Magpie references the plugin and does not vendor or fork it.
The plugin brings the rubric and the skills that apply it;
the Magpie security skills keep the consent conversation, the pull request, the review loop and the scrub of public text around each action.

## Prerequisites

- **Runtime:** Claude Code with the `threat-model@threat-model` plugin installed at user scope.
  The plugin is published for no other harness; elsewhere every action resolves to [`built-in`](https://github.com/apache/magpie/tree/v0-9-test/tools/security-model-built-in), following the same rubric by URL.
  It comes from a marketplace Magpie does not publish, so adding it is the user's trust decision:
  `/plugin marketplace add alpha-omega-security/threat-model`, then `/plugin install threat-model@threat-model`.
  Magpie never installs or updates it unasked.
- **CLIs:** None.
- **Credentials / auth:** None.
- **Network:** read access to the plugin's marketplace when installing or updating it.

## Operations

| Action | Plugin skill | Notes |
|---|---|---|
| `prepare` | `threat-model` (orchestrator over `threat-model-recon`, `threat-model-surface`, `threat-model-interview`, `threat-model-authoring`) | `security-model-prepare` runs the orchestrator and keeps everything around it |
| `backtest` | `threat-model-backtest` | Routes a stratified historical corpus through the draft before sign-off |
| `route` | `threat-model-triage` | One finding to exactly one §1.17 disposition, with citations |
| `export` | `threat-model-sidecar` | `threat-model.yaml` and the flat `threat-model.json` (§1.19) |
| `verify` | — | Resolves to `built-in` (`security-model-verify`) |
| `update` | — | Resolves to `built-in` (`security-model-update`) |

With the fallback for `verify` and `update`, this is a complete implementation.

## Interface mapping

The plugin writes the §1.1–§1.19 structure, the same sections [`built-in`](https://github.com/apache/magpie/blob/v0-9-test/tools/security-model-built-in/README.md#interface-mapping) maps with the default rubric.
The rubric pin is the installed plugin's version and short commit, `Alpha-Omega threat-model <version> @ <commit>`; on Claude Code they are in `installed_plugins.json` under `threat-model@threat-model`.

## Configuration

```yaml
security_model:
  implementation: alpha-omega
  rubric: https://github.com/alpha-omega-security/threat-model
```
