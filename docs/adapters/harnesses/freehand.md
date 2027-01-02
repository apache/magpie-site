# Microsoft Freehand

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/adapters/harnesses/freehand/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/adapters/harnesses/freehand.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

**Capability:** platform:harness

Microsoft Research's [Freehand](https://github.com/microsoft/FreeHand) (`freehand-ai` on PyPI, alpha `0.1.x`) is a minimal agent harness built around a single bash tool, an editable memory transcript, and a short runtime prompt.

## Harness contract

| Surface | Freehand contract | Magpie integration |
|---|---|---|
| Instruction file | `AGENTS.md` (repo root down to cwd, trusted folders) | repo root `AGENTS.md` |
| Project skills | `.agents/skills/` and `.freehand/skills/` (trusted folders) | `universal` target in `agents.md` |
| Pre-tool hook | `pre_bash` in `~/.freehand/config.json` | `agent-guard --freehand`; [stage the engine](/docs/setup/staged-guard-engine#freehand-without-a-snapshot) |
| Sandbox / approval | None (commands run with caller permissions) | Must run inside container or VM (`tools/agent-isolation`) |
| Config & credentials | `~/.freehand/config.json`, `~/.freehand/auth.json` (0600), `~/.freehand/sessions/` | Sandbox deny list covers `~/.freehand/` |
| MCP config | `mcp_servers` in `~/.freehand/config.json` (`freehand mcp add`) | Never auto-loaded from repository |
| Headless runner | `freehand -p "..." --json` (JSONL on stdout) | `tools/spec-loop/` |

## Skill loading

Freehand reads `AGENTS.md` (from repo root down to `cwd`) and `SKILL.md` directories (Agent Skills format) from `.agents/skills/` and `.freehand/skills/` only in explicitly trusted folders (recorded in `~/.freehand/config.json`), so it uses the `universal` row in [`plugins/magpie-setup/skills/setup/agents.md`](https://github.com/apache/magpie/blob/v0-9-test/plugins/magpie-setup/skills/setup/agents.md).

## Trust and security boundary

Freehand has **no built-in sandbox and no approval prompt**: commands run directly with the caller's permissions. It supports a `pre_bash` hook in `~/.freehand/config.json` that sees each command first and can refuse it, and stores credentials in `~/.freehand/auth.json` (mode `0600`). Register the [fail-closed hook recipe](https://github.com/apache/magpie/blob/v0-9-test/tools/agent-guard/README.md#freehand) and [stage its engine](/docs/setup/staged-guard-engine#freehand-without-a-snapshot) under `~/.local/share/apache-magpie/freehand/agent-guard/`; `MAGPIE_AGENT_GUARD_SRC` is an override for framework development. Run Freehand inside a container or VM using [`tools/agent-isolation`](https://github.com/apache/magpie/tree/v0-9-test/tools/agent-isolation) and the [vetted-operations contract](/docs/adapters/harnesses/vetted-operations).

## Privacy-LLM

Freehand is a harness, not a model provider.
The model it calls must be one approved in [`tools/privacy-llm/models.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/privacy-llm/models.md) or `<project-config>/privacy-llm.md`.

## Spec-loop runner

Freehand can be invoked headlessly via `freehand -p "<prompt>" --json` (one JSON event per line on stdout) in `tools/spec-loop/`; see [`tools/spec-loop/README.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/spec-loop/README.md) and [`spec-loop-runner.md`](/docs/specs/spec-loop-runner) for the runner contract, effort mapping, and safety boundary.

## Known limitations

- Alpha (`0.1.x` since 2026-12-02); CLI flags and skill-discovery behavior may evolve.
- No built-in sandbox or approval prompt; requires OS-level or container isolation (`tools/agent-isolation`).

## Upstream references

- [microsoft/FreeHand](https://github.com/microsoft/FreeHand)
- [arXiv 2612.02442](https://arxiv.org/abs/2612.02442)
