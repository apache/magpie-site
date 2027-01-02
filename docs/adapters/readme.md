# Adapters and runtimes

Rendered page: https://magpie-dev.staged.apache.org/docs/adapters/readme/

Source: https://github.com/apache/magpie/blob/main/docs/adapters/README.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

A Magpie skill names no vendor. It says *what* it needs — open a pull
request, fetch a mail thread, read a committee roster — and an **adapter**
binds that request to one concrete service. A **runtime** is the other half:
the agentic harness that executes the skill in the first place.

Both are swappable by configuration rather than by rewriting a skill, which
is what [vendor neutrality](/docs/vendor-neutrality) means in practice. This
section is the map of what exists and how to add what does not.

## Harnesses

Running something else? [**Adding a new agent harness**](/docs/adapters/add-a-harness)
names every step to wire a new runtime in so it loads skills and enforces
the action guard like the rest.

One page per supported agentic harness, each declaring
`capability:platform`:

- [**Aider**](/docs/adapters/harnesses/aider) — terminal pair programming agent harness.
- [**Antigravity**](/docs/adapters/harnesses/antigravity) — plugin install, user-scope `PreToolUse`
  guard, terminal sandbox and permission rules. Experimental.
- [**Codex**](/docs/adapters/harnesses/codex) — first-class harness.
- [**Copilot CLI**](/docs/adapters/harnesses/copilot) — standalone CLI and Coding Agent.
- [**Cursor**](/docs/adapters/harnesses/cursor) — Composer and the Agent CLI.
- [**Grok Build**](/docs/adapters/harnesses/grok) — `PreToolUse` action-guard integration.
- [**JetBrains Junie**](/docs/adapters/harnesses/junie) — native `.agents/skills/` and `AGENTS.md`, plus an Early Access `PreToolUse` action guard.
- [**Goose**](/docs/adapters/harnesses/goose) — per-user plugin with a `PreToolUse` guard hook;
  `agent-iso goose` runs the whole process in sandbox-runtime, in approve mode. Experimental.
- [**Kiro CLI**](/docs/adapters/harnesses/kiro) — setup snapshot or a Kiro Power, no marketplace; guard on
  `preToolUse`.
- [**Local LLM**](/docs/adapters/harnesses/local-llm) — Ollama, llama.cpp, vLLM.
- [**OpenCode**](/docs/adapters/harnesses/opencode) — guard plugin on `tool.execute.before`.
- [**OpenHands**](/docs/adapters/harnesses/openhands) — guide only: skills load through the family plugins;
  no action guard or isolation profile yet.
- [**Pi**](/docs/adapters/harnesses/pi) — one per-user package install: skills, action guard,
  permission rules and an OS sandbox for bash. Experimental.

### What isolation each harness actually gets

Not the same thing, and the differences matter more than the similarities.
Every harness gets the clean-environment layer, though it is untested with OpenHands;
the table below shows which ones the action guard reaches.

| Harness | Clean environment | Filesystem sandbox | Action guard |
|---|---|---|---|
| **Claude Code** | `claude-iso` | Seatbelt / bubblewrap, plus a per-repo allowlist | ✅ `PreToolUse` |
| **Antigravity** | `agent-iso agy` | terminal sandbox + user-scope permission rules | ✅ `PreToolUse` |
| **OpenCode** | `opencode-iso` | ❌ **none** from Magpie (run one around the agent) | ✅ `tool.execute.before` |
| **Pi** | `agent-iso pi` | sandbox-runtime (Seatbelt / bubblewrap) for bash, from the Claude baseline | ✅ `tool_call` extension |
| **Kiro CLI** | `kiro-iso` | ❌ **none** from Magpie (run one around the agent) | ✅ `PreToolUse` (`.kiro/hooks/`) |
| **Grok Build** | `grok-iso` | ❌ **none** | ✅ `PreToolUse` |
| **JetBrains Junie** | `junie --sandbox` (srt; MCP and hooks unsandboxed) | `/brave` levels and `~/.junie/allowlist.json` | ✅ `PreToolUse` (Early Access) |
| **OpenAI Codex CLI** | `agent-iso codex` | Codex's own sandbox and exec policy, statically validated by [sandbox-lint](https://github.com/apache/magpie/blob/main/tools/sandbox-lint/README.md) | ✅ `PreToolUse` (`--codex`) plus exec-policy rules |
| **Cursor** | `agent-iso cursor-agent` | Cursor's own policy | ❌ **none** |
| **Goose** | `agent-iso goose` | sandbox-runtime around the whole Goose process, from the Claude baseline; approve mode | ✅ `PreToolUse` plugin hook |
| **Aider** | `agent-iso aider` | Aider's own policy / git repository map | ❌ **none** |
| **OpenHands** | `agent-iso` untested | ❌ **none** from Magpie (use one of OpenHands' container setups) | ❌ **none** |
| **Copilot CLI** | `agent-iso copilot` | Copilot's own approval prompts | ✅ `preToolUse` |

**What the last column costs.** The action guard is what deterministically
refuses a command that would break a hard framework rule — pinging maintainers,
a `Co-Authored-By` trailer, `--no-verify`, marking a PR ready prematurely,
emptying a PR by force-push. On Cursor, Aider and OpenHands those rules are instructions
the model is asked to follow, not a gate that stops it. These harnesses have
their own approval prompts, and none of them know Magpie's rules out of the box.

That is a gap in the framework, not in those tools: `agent-guard`'s core is
harness-neutral and each supported harness needed only a thin adapter. See
[`tools/agent-guard/README.md`](https://github.com/apache/magpie/blob/main/tools/agent-guard/README.md) for the shape
one takes, and [adding a harness](/docs/adapters/add-a-harness) for where it plugs in.

## Adapters

- [**Adapter registry**](/docs/adapters/registry) — the discovery index of the tool
  adapters that ship with the framework, and the organizations they come
  from.
- [**Authoring an adapter**](/docs/adapters/authoring) — what to do when Magpie ships no
  adapter for your backend: a forge, a CNA tool, a chat system.
